'use strict';
// 地下室出口（48×32 像素）：水泥框、往下的樓梯、兩側打開的鐵門、一盞小燈
// 先畫「開口朝下」的版本，出口在出生點下面時（開口朝上）上下翻轉
function drawHatch(g, h) {
  const c = document.createElement('canvas'); c.width = 48; c.height = 32;
  const q = c.getContext('2d'), R_ = (x, y, w, h2, col) => { q.fillStyle = col; q.fillRect(x, y, w, h2); };
  R_(0, 0, 48, 32, '#5e5e5a'); R_(0, 0, 48, 2, '#7a7a74'); R_(0, 30, 48, 2, '#4a4a46');   // 水泥框
  for (let i = 0; i < 12; i++) R_(rnd(46), rnd(30), 2, 1, '#52524e');                       // 水泥上的髒污
  R_(8, 5, 32, 27, '#121212');                                                                // 往下的開口
  for (let i = 0; i < 6; i++) {                                                               // 樓梯：越往裡面越暗（越深）
    const y = 27 - i * 4, l = 90 - i * 13;
    R_(9, y, 30, 3, `rgb(${l},${l - 4},${l - 10})`); R_(9, y, 30, 1, `rgb(${l + 20},${l + 16},${l + 10})`);
  }
  R_(6, 4, 2, 28, '#3a3a38'); R_(40, 4, 2, 28, '#3a3a38');                                  // 兩側的牆
  for (const x of [1, 42]) {                                                                  // 打開的鐵門（貼在兩側）
    R_(x, 5, 5, 25, '#4a5058'); R_(x, 5, 5, 1, '#6a727c'); R_(x, 29, 5, 1, '#2a2e34');
    R_(x + 1, 8, 1, 1, '#8a929c'); R_(x + 3, 8, 1, 1, '#8a929c'); R_(x + 1, 26, 1, 1, '#8a929c'); R_(x + 3, 26, 1, 1, '#8a929c');
  }
  R_(21, 1, 6, 3, '#2a2a28'); R_(22, 2, 4, 1, '#ffd36b');                                   // 門口上方的小燈
  R_(19, 4, 10, 1, 'rgba(255,211,107,.35)');
  g.save();
  const X = h.tx * TILE, Y = h.ty * TILE;
  if (h.up) { g.translate(X, Y + 32); g.scale(1, -1); g.drawImage(c, 0, 0); }
  else g.drawImage(c, X, Y);
  g.restore();
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + 2, h.up ? Y - 2 : Y + 32, 46, 2);         // 影子
}
// 地下室出口的門關上的動畫：角色走出來（可以操作）後 0.6 秒開始，0.8 秒內兩片鐵門從兩側合起來
// 合上時「哐」一聲、揚起灰塵；關好後門口的小燈從黃色變成紅色（鎖上了）
const HATCH_WAIT = .6, HATCH_CLOSE = .8;
function updateHatch(dt) {
  const h = M.hatch; if (!h || h.closed || M.theme === 'town') return;   // 廢棄小鎮的門不關（可以原路返回）
  h.t = (h.t || 0) + dt;
  if (h.t >= HATCH_WAIT + HATCH_CLOSE) {
    h.closed = true;
    const cx = (h.tx + 1.5) * TILE, cy = (h.ty + 1) * TILE;
    for (let k = 0; k < 14; k++) R.particles.push({ x: cx + rr(-14, 14), y: cy + rr(-6, 8), vx: rr(-30, 30), vy: rr(-25, 5), life: rr(.3, .6), col: k % 2 ? '#8a8a84' : '#6a6a64', s: 2 });   // 灰塵
    if (AC) { sfxShot(.22, .3); const o = spatial({ x: cx, y: cy }, 300); const s = AC.createOscillator(), g = AC.createGain();
      s.type = 'square'; s.frequency.value = 85; g.gain.setValueAtTime(.25, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .25);
      s.connect(g).connect(o); s.start(); s.stop(AC.currentTime + .25); }   // 「哐」的關門聲（有左右方向）
  }
}
function drawHatchDoors() {
  const h = M.hatch; if (!h) return;
  const k = h.closed ? 1 : clamp(((h.t || 0) - HATCH_WAIT) / HATCH_CLOSE, 0, 1);
  if (k <= 0) return;
  const e = k * k * (3 - 2 * k);
  ctx.save();
  ctx.translate(h.tx * TILE, h.ty * TILE);
  if (h.up) { ctx.translate(0, 32); ctx.scale(1, -1); }   // 開口朝上的出口：上下翻轉
  const R_ = (x, y, w, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, hh); };
  R_(1, 5, 5, 25, '#5e5e5a'); R_(42, 5, 5, 25, '#5e5e5a');   // 原本貼在兩側、打開的門不見了（被拉去關上）
  ctx.beginPath(); ctx.rect(6, 4, 36, 27); ctx.clip();      // 門只畫在開口範圍裡
  const door = (x, flip) => {                                // 一片鐵門（16 寬），有鉚釘、中間的補強條
    R_(x, 5, 16, 26, '#4a5058'); R_(x, 5, 16, 1, '#6a727c'); R_(x, 30, 16, 1, '#2a2e34');
    R_(x + 2, 16, 12, 2, '#3a4048');
    for (const ry of [8, 27]) for (const rx of [2, 13]) R_(x + rx, ry, 1, 1, '#8a929c');
    R_(flip ? x + 15 : x, 5, 1, 26, '#2a2e34');              // 門縫
  };
  door(8 - 16 * (1 - e), false); door(24 + 16 * (1 - e), true);
  ctx.restore();
  ctx.save(); ctx.translate(h.tx * TILE, h.ty * TILE); if (h.up) { ctx.translate(0, 32); ctx.scale(1, -1); }
  ctx.fillStyle = h.closed ? '#ff3a2a' : '#ffd36b'; ctx.fillRect(22, 2, 4, 1);   // 門口的小燈：關好變紅色
  if (h.closed) { ctx.fillStyle = 'rgba(255,58,42,.3)'; ctx.fillRect(19, 4, 10, 1); }
  ctx.restore();
}
// 樓梯間的一格（kind）：31 轉身的平台、32 往上走的台階（越上面越亮＝越高）、33 往下走的台階（越下面越暗）
//                       34 樓梯底部（一樓，第二段的下面：暗暗的斜面）、35 樓梯井的欄杆（二樓，看得到下面一層）
function drawStairTile(g, X, Y, kind, row = 0) {
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  if (kind === FURN.STAIR_LANDING) { R_(X, Y, TILE, TILE, '#6e6a5e'); R_(X, Y, TILE, 1, '#8a8678'); R_(X, Y + 15, TILE, 1, '#4a463e'); return; }   // 平台：一半的高度（中等亮度）
  if (kind === FURN.STAIR_BOTTOM) { R_(X, Y, TILE, TILE, '#2a2622'); for (let k = 0; k < 4; k++) R_(X, Y + k * 4, TILE, 1, '#3a3530'); return; }
  if (kind === FURN.STAIR_TO_B1) {                                                   // 第 157 項：往地下室走的樓梯（一樓這段）：越往北（越深）越暗
    R_(X, Y, TILE, TILE, '#141210');
    for (let k = 0; k < 4; k++) {
      const s = row * 4 + k, l = Math.round(120 - (12 - s) * 7);         // s：從上數第幾階（上面＝最深＝最暗）
      R_(X + 1, Y + k * 4, 14, 3, `rgb(${l},${l - 6},${l - 14})`); R_(X + 1, Y + k * 4, 14, 1, `rgb(${l + 18},${l + 12},${l + 4})`);
      R_(X + 1, Y + k * 4 + 3, 14, 1, 'rgba(0,0,0,.5)');
    }
    return;
  }
  if (kind === FURN.STAIR_RAIL) {
    R_(X, Y, TILE, TILE, '#16140f');                                  // 往下看：一樓的樓梯（暗暗的）
    for (let k = 0; k < 4; k++) R_(X + 1, Y + 1 + k * 4, 14, 2, '#2e2a24');
    R_(X, Y, TILE, 2, '#8a7a5a'); R_(X, Y, 2, TILE, '#8a7a5a');      // 欄杆
    for (let k = 2; k < TILE; k += 5) R_(X + k, Y, 1, 4, '#6a5a3e');
    return;
  }
  // 台階：兩段樓梯一共 24 階，用「高度」決定亮度（越高越亮）。row＝這一格是這段樓梯從上數來第幾格（0～2）
  //   第一段（32，一樓 → 平台，往上＝往北走）：最下面那格最暗，靠近平台的中等
  //   第二段（33，平台 → 二樓，往上＝往南走）：靠近平台的中等，最下面那格（接二樓地板）最亮
  R_(X, Y, TILE, TILE, '#1e1b17');
  for (let k = 0; k < 4; k++) {
    const s = kind === FURN.STAIR_UP ? (2 - row) * 4 + (3 - k) : 12 + row * 4 + k;   // 第幾階（0 = 最低）
    const l = Math.round(48 + (s + 1) / 24 * 120);                       // 高度 → 亮度
    R_(X + 1, Y + k * 4, 14, 3, `rgb(${l},${l - 6},${l - 14})`);
    R_(X + 1, Y + k * 4, 14, 1, `rgb(${l + 22},${l + 16},${l + 6})`);    // 踏面的亮邊
    R_(X + 1, Y + k * 4 + 3, 14, 1, 'rgba(0,0,0,.45)');                  // 下一階的陰影
  }
}
// 擋住樓梯的那兩面牆（一樓看到的第二段、二樓看到的第一段）：粉刷的室內牆（第 117 項）
// 2 格寬 × 3 格：最上面一排是牆頂（深色），下面兩排是朝南的牆面（粉刷的顏色跟著建築），最下面有踢腳板
// row：從上數第幾排（0～2）、col：這面牆的左邊那格（0）或右邊那格（1）；牆上隨機掛一樣裝飾（每棟固定）
const STAIR_WALL_COL = { office: '#a8b4c4', market: '#d8d0bc', house: '#d8c49a', shop: '#d0c8b0', cabin: '#b89a70', police: '#b4bcc8' };
// opt（第 167 項，往地下室的樓梯間用）：{ sign: 'B1' 或 '1F'（固定掛這塊指示牌）, col: 牆的顏色 }
function drawStairWall(g, X, Y, row, col, b, fl = 0, opt = null) {
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const wall = (opt && opt.col) || STAIR_WALL_COL[b.type] || STAIR_WALL_COL.house;
  col = col >= 3 ? col - 3 : col;                                      // 一樓那面在右邊（c0+3、c0+4）
  if (row <= 0) {                                                      // 牆頂
    R_(X, Y, TILE, TILE, '#34343a'); R_(X, Y, TILE, 1, '#55555e'); R_(X, Y + 13, TILE, 3, '#26262b');
    if (col === 0) R_(X, Y, 1, TILE, '#22222a'); else R_(X + 15, Y, 1, TILE, '#22222a');
    return;
  }
  R_(X, Y, TILE, TILE, wall);                                          // 粉刷的牆面
  if (b.type === 'house') for (let k = 2; k < TILE; k += 4) R_(X + k, Y, 1, TILE, shade(wall, -.06));   // 民房：淡淡的條紋壁紙
  if (row === 1) R_(X, Y, TILE, 2, 'rgba(0,0,0,.3)');                  // 牆頂下面的影子
  if (row === 2) { R_(X, Y + 12, TILE, 4, shade(wall, -.45)); R_(X, Y + 12, TILE, 1, shade(wall, -.2)); }   // 踢腳板
  if (col === 0) R_(X, Y, 1, TILE, shade(wall, -.3)); else R_(X + 15, Y, 1, TILE, shade(wall, -.3));
  if (row !== 2 || col !== 1) return;                                 // 等整面牆（4 格）都畫完，最後一格時再畫裝飾，才不會被後面的格子蓋掉
  // 裝飾：畫在這面牆中間（兩格寬、兩格高的牆面上），每棟建築固定一種
  X -= 16; Y -= 16;                                                    // 換成牆面左上角
  if (opt && opt.sign) {                                               // 第 167 項：往地下室的指示牌（B1：白底黑字、往下的箭頭；1F：綠底白字、往上的箭頭）
    const cx = X + 16, cy = Y + 12, b1 = opt.sign === 'B1', bg = b1 ? '#f0ece0' : '#2a8a4a', fg = b1 ? '#1a1a1e' : '#f0f8f0';
    R_(cx - 11, cy - 7, 22, 14, '#1a1a1e'); R_(cx - 10, cy - 6, 20, 12, bg); R_(cx - 10, cy - 6, 20, 1, 'rgba(255,255,255,.35)');
    g.fillStyle = fg; g.font = 'bold 7px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(opt.sign, cx - 9, cy + .5);
    const ax = cx + 5;                                                 // 箭頭
    R_(ax, cy - 3, 1, 7, fg);
    for (let k = 0; k < 3; k++) R_(ax - k, b1 ? cy + 3 - k : cy - 3 + k, 2 * k + 1, 1, fg);
    R_(cx - 10, cy + 7, 20, 1, 'rgba(0,0,0,.3)');                       // 牌子下面的影子
    return;
  }
  const pick = b.type === 'office' ? 0 : (b.x * 7 + b.y * 13) % 6, cx = X + 16, cy = Y + 12;   // 第 159 項：辦公室一定掛時鐘
  if (pick === 0) {                                                    // 時鐘（指針每一幀照遊戲時間畫，見 drawClocks）
    drawClockFace(g, cx, cy, clockStopped(b) ?? 600, clockStopped(b) != null);
    b.clocks = b.clocks || [];                                         // 記住位置（換成整張地圖的座標）
    const wx = cx + (fl ? b.x * TILE : 0), wy = cy + (fl ? b.y * TILE : 0);
    if (!b.clocks.some(c => c.fl === fl)) b.clocks.push({ x: wx, y: wy, fl });
  } else if (pick === 1) {                                             // 掛畫：小相框＋風景
    R_(cx - 8, cy - 6, 16, 12, '#6a4a28'); R_(cx - 7, cy - 5, 14, 10, '#8ac0e0');
    R_(cx - 7, cy + 1, 14, 4, '#4a7a3a'); R_(cx - 3, cy - 1, 6, 2, '#5a8a44'); R_(cx + 3, cy - 4, 2, 2, '#f0e070');
  } else if (pick === 2) {                                             // 辦公室：公告欄／超市、民房：海報
    if (b.type === 'office') { R_(cx - 9, cy - 6, 18, 13, '#5a4228'); R_(cx - 8, cy - 5, 16, 11, '#b08a58'); R_(cx - 6, cy - 3, 5, 6, '#f0ece0'); R_(cx + 1, cy - 4, 5, 4, '#f0e070'); R_(cx + 1, cy + 1, 6, 3, '#e8e8f0'); R_(cx - 4, cy - 4, 1, 1, '#c03030'); }
    else { R_(cx - 6, cy - 8, 12, 16, '#c8342a'); R_(cx - 5, cy - 6, 10, 3, '#f0d050'); R_(cx - 4, cy - 1, 8, 1, '#f0ece0'); R_(cx - 4, cy + 2, 6, 1, '#f0ece0'); R_(cx - 6, cy + 7, 12, 1, 'rgba(0,0,0,.3)'); }
  } else if (pick === 3) {                                             // 滅火器箱
    R_(cx + 2, cy - 6, 9, 15, '#7a1a14'); R_(cx + 3, cy - 5, 7, 13, '#c8342a'); R_(cx + 4, cy - 3, 5, 3, '#f0ece0'); R_(cx + 5, cy + 2, 3, 4, '#3a3a3e');
  } else {                                                             // 留白：只有一點髒污
    for (let k = 0; k < 3; k++) R_(X + 4 + k * 9, Y + 6 + (k % 2) * 8, 3, 5, 'rgba(60,50,40,.12)');
  }
}
// ---- 第 159 項：時鐘跟著遊戲時間走 ----
// 壞掉的時鐘（約 20%，每棟固定）：停在某個時間不動、玻璃有裂痕；回傳停住的時間（一天裡的第幾分鐘），沒壞回傳 null
function clockStopped(b) { const h = (b.x * 31 + b.y * 17) % 10; return h < 2 ? (b.x * 97 + b.y * 53) % 720 : null; }
// 畫一個時鐘：外框、錶面、12 個刻度、時針（短）、分針（長）、中心紅點；min＝一天裡的第幾分鐘
function drawClockFace(g, cx, cy, min, broken) {
  g.fillStyle = '#2a2a2e'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
  g.fillStyle = '#f0ece0'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
  g.fillStyle = '#8a867c'; for (let k = 0; k < 12; k += 3) { const a = k / 12 * 6.283; g.fillRect(Math.round(cx + Math.sin(a) * 4), Math.round(cy - Math.cos(a) * 4), 1, 1); }
  const hand = (a, len, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(cx + .5, cy + .5); g.lineTo(cx + .5 + Math.sin(a) * len, cy + .5 - Math.cos(a) * len); g.stroke(); };
  hand(((min / 60) % 12) / 12 * 6.283, 2.6, 1.2, '#222');             // 時針
  hand((min % 60) / 60 * 6.283, 4.2, .9, '#222');                     // 分針
  g.fillStyle = '#a03020'; g.fillRect(cx, cy, 1, 1);
  if (broken) { g.strokeStyle = 'rgba(80,80,90,.8)'; g.lineWidth = .6; g.beginPath(); g.moveTo(cx - 4, cy - 2); g.lineTo(cx - 1, cy); g.lineTo(cx + 1, cy - 3); g.moveTo(cx - 1, cy); g.lineTo(cx + 2, cy + 4); g.stroke(); }   // 玻璃裂痕
}
// 每一幀把畫面上的時鐘重畫一次（指針照遊戲時間）；fl：0＝一樓的地圖、某棟建築＝那棟的二樓
function drawClocks(fl) {
  const now = clockH() * 60;
  for (const b of M.buildings || []) {
    if (!b.clocks || (fl && fl !== b)) continue;
    for (const c of b.clocks) {
      if ((c.fl ? 1 : 0) !== (fl ? 1 : 0)) continue;
      if (c.x < cam.x - 10 || c.x > cam.x + VW + 10 || c.y < cam.y - 10 || c.y > cam.y + VH + 10) continue;
      const st = clockStopped(b); drawClockFace(ctx, c.x, c.y, st ?? now, st != null);
    }
  }
}
// 樓梯間的扶手：左、右、上三邊畫矮牆＋金屬扶手（ox, oy：畫在二樓圖上時要扣掉建築的位置）
function drawRails(g, well, ox = 0, oy = 0) {
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x - ox, y - oy, w, h); };
  const X0 = well.c0 * TILE, X1 = (well.c0 + 5) * TILE, Y0 = well.r0 * TILE, Y1 = (well.r0 + 4) * TILE;
  R_(X0 - 1, Y0 - 1, X1 - X0 + 2, 3, '#3a342c'); R_(X0 - 1, Y0 - 1, X1 - X0 + 2, 1, '#b8b2a4');   // 上面
  for (const X of [X0 - 1, X1 - 2]) { R_(X, Y0 - 1, 3, Y1 - Y0 + 1, '#3a342c'); R_(X + 1, Y0 - 1, 1, Y1 - Y0 + 1, '#b8b2a4'); }   // 左右
  for (let x = X0 + 4; x < X1 - 2; x += 8) R_(x, Y0 + 2, 1, 2, '#6a645a');                       // 扶手的柱子（影子）
  for (let y = Y0 + 6; y < Y1; y += 8) { R_(X0 + 2, y, 2, 1, '#6a645a'); R_(X1 - 4, y, 2, 1, '#6a645a'); }
}
// ---- 牆、窗戶從上面看的樣子（第 145、146 項）----
// mat：0 水泥（超市、辦公室、加油站、圍牆）、1 磚（民房）、2 木板（小木屋）、3 淺色隔間板（辦公室內牆）
// 第 225 項：民房的外牆有好幾種（每棟隨機挑一種，存在 b.wallK）；材質編號＝10＋在這個表裡的位置
const HOUSE_WALLS = [
  { k: 'brick', base: '#8a5a44', hi: '#a8735a', line: '#5e3a2a' },     // 紅磚（原本的樣子）
  { k: 'brick', base: '#5e4436', hi: '#76584a', line: '#3e2a20' },     // 深棕磚
  { k: 'brick', base: '#74706a', hi: '#8c8882', line: '#4c4844' },     // 灰磚
  { k: 'plaster', base: '#b8a684', hi: '#cbbb9a' },                    // 米黃灰泥
  { k: 'plaster', base: '#a88a62', hi: '#bc9e76' },                    // 土黃灰泥
  { k: 'white', base: '#c4c2b8', hi: '#dad8ce' },                      // 白色外牆
  { k: 'siding', base: '#7e98a4' },                                    // 橫木板：淡藍
  { k: 'siding', base: '#88a080' },                                    // 橫木板：淡綠
  { k: 'siding', base: '#c2b48c' },                                    // 橫木板：奶油色
];
// 第 226 項：每棟民房還有損壞程度 b.dmg（0 完好 30%、1 破舊 45%、2 嚴重 25%），只畫在外牆上（室內的隔間牆不壞）
// 材質編號＝10＋外牆種類＋損壞程度×16
function houseWallMat(b, edge) {
  if (b.wallK === undefined) b.wallK = Math.random() * HOUSE_WALLS.length | 0;
  if (b.dmg === undefined) { const r = Math.random(); b.dmg = r < .3 ? 0 : r < .75 ? 1 : 2; }
  return 10 + b.wallK + (edge ? b.dmg * 16 : 0);
}
const tileHash = (a, b) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
// 外牆的損壞：裂縫、藤蔓、塗鴉（破舊以上）；燒焦、破洞釘木板（嚴重）
// ox, oy：只影響「隨機」（第 227 項：南面外牆畫在每棟自己的小圖上，加上房子的位置，每棟才不會壞在同樣的地方）
// noBurn：不畫燒焦（第 228 項：南面外牆不要燒焦的黑痕）
function wallDamage(g, X, Y, dmg, ox = 0, oy = 0, noBurn = false) {
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const tx = (X / TILE | 0) + ox, ty = (Y / TILE | 0) + oy, hh = tileHash(tx, ty);
  if (dmg === 2 && !noBurn) {                                     // 燒焦：以 2×2 格為一塊算，相鄰幾格的黑色連成一大片
    const bx = tx >> 1, by = ty >> 1, bh = tileHash(bx + 999, by);
    if (bh % 10 < 4) {
      const cx = (bx * 2 + 1 - ox) * TILE + (bh >> 4) % 9 - 4, cy = (by * 2 + 1 - oy) * TILE + (bh >> 8) % 9 - 4;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 20);
      gr.addColorStop(0, 'rgba(14,10,8,.82)'); gr.addColorStop(.55, 'rgba(24,16,10,.45)'); gr.addColorStop(1, 'rgba(24,16,10,0)');
      g.fillStyle = gr; g.fillRect(X, Y, TILE, TILE);
    }
  }
  if (hh % 10 < (dmg === 2 ? 4 : 3)) {                             // 裂縫：從上往下歪歪斜斜的細線
    let x = X + 3 + (hh >> 4) % 10, y = Y + 2 + (hh >> 8) % 3;
    g.fillStyle = 'rgba(30,24,20,.75)';
    for (let k = 0; k < 9; k++) { g.fillRect(x, y, 1, 1); y++; x += ((hh >> (k + 10)) & 3) === 0 ? -1 : ((hh >> (k + 10)) & 3) === 1 ? 1 : 0; if (k === 4 && hh & 1) g.fillRect(x + 1, y, 2, 1); }
  }
  const vh = (hh >> 12) % 13;
  if (vh < 3) {                                                   // 藤蔓：從牆腳往上爬
    for (let k = 0; k < 3; k++) {
      const vx = X + 1 + ((hh >> (k * 3)) % 13), top = Y + 4 + ((hh >> (k * 4 + 2)) % 8);
      R_(vx, top, 1, Y + 15 - top, '#2e4424');
      for (let y = top; y < Y + 14; y += 3) R_(vx + ((y >> 1) & 1 ? 1 : -1), y, 2, 2, (y + k) % 2 ? '#4a6e34' : '#3a5a2a');
    }
  }
  if (hh % 31 === 7) {                                            // 塗鴉：一筆彎彎曲曲的噴漆
    g.fillStyle = ['#d04a8a', '#4ab8d0', '#e0c040', '#e8e8e0'][(hh >> 5) & 3];
    for (let k = 0; k < 12; k++) g.fillRect(X + 2 + k, Y + 7 + Math.round(Math.sin(k * .9 + hh) * 2.5), 1, 2);
  }
  if (dmg === 2 && hh % 17 === 3) {                               // 破洞，用木板釘起來
    R_(X + 3, Y + 4, 10, 8, '#141210'); R_(X + 2, Y + 5, 1, 5, '#141210'); R_(X + 13, Y + 6, 1, 4, '#141210');
    for (const py of [Y + 4, Y + 9]) { R_(X + 1, py, 14, 3, '#8a6a44'); R_(X + 1, py + 2, 14, 1, '#5e4428'); R_(X + 2, py + 1, 1, 1, '#2a2420'); R_(X + 13, py + 1, 1, 1, '#2a2420'); }
  }
}
// 窗戶的損壞：破舊＝偶爾裂開；嚴重＝打破（黑洞＋碎玻璃）或釘上木板。gx,gy,gw,gh＝玻璃的範圍
function winDamage(g, X, Y, dmg, gx, gy, gw, gh, ox = 0, oy = 0) {
  if (!dmg) return;
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const r = tileHash((X / TILE | 0) + ox, (Y / TILE | 0) + 500 + oy) % 100;
  if (dmg === 2 && r < 30) {                                      // 釘木板
    R_(gx, gy, gw, gh, '#1a1c1e');
    const hz = gw >= gh;
    for (let k = 0; k < 2; k++) {
      if (hz) { const x = gx + 1 + k * (gw / 2 | 0); R_(x, Y + 2, 3, 12, '#8a6a44'); R_(x + 2, Y + 2, 1, 12, '#5e4428'); R_(x + 1, Y + 3, 1, 1, '#2a2420'); R_(x + 1, Y + 12, 1, 1, '#2a2420'); }
      else { const y = gy + 1 + k * (gh / 2 | 0); R_(X + 2, y, 12, 3, '#8a6a44'); R_(X + 2, y + 2, 12, 1, '#5e4428'); R_(X + 3, y + 1, 1, 1, '#2a2420'); R_(X + 12, y + 1, 1, 1, '#2a2420'); }
    }
  } else if (dmg === 2 && r < 70 || dmg === 1 && r < 20) {        // 打破（嚴重）／裂開（破舊）
    const cx = gx + gw / 2 + (r % 5) - 2, cy = gy + gh / 2 + (r % 3) - 1;
    if (dmg === 2) {                                              // 中間一個黑洞，邊緣是尖尖的碎玻璃
      g.fillStyle = '#16191c'; g.beginPath();
      const n = 7; for (let k = 0; k < n; k++) { const a = k / n * 6.283, rr = (k % 2 ? .25 : .5) * Math.min(gw, gh) + (r >> k & 1); g.lineTo(cx + Math.cos(a) * rr * (gw / Math.min(gw, gh)) * .8, cy + Math.sin(a) * rr * (gh / Math.min(gw, gh)) * .8); }
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(230,245,255,.8)';                         // 裂痕：從中心往外放射的白線
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + r; for (let d = 2; d < 7; d++) { const px = Math.round(cx + Math.cos(a) * d), py = Math.round(cy + Math.sin(a) * d); if (px >= gx && px < gx + gw && py >= gy && py < gy + gh) g.fillRect(px, py, 1, 1); } }
  }
}
function wallTile(g, X, Y, mat, s) {
  if (mat >= 26) { wallTile(g, X, Y, 10 + (mat - 10) % 16, s); wallDamage(g, X, Y, (mat - 10) >> 4); return; }   // 第 226 項：損壞過的外牆＝原本的牆＋損壞
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const hw = mat >= 10 ? HOUSE_WALLS[mat - 10] : null, h = (s * 7 + 3) % 11;   // h：每格不一樣的小變化（斑點、掉漆的位置）
  if (hw && hw.k === 'brick') {                                 // 磚（三種顏色）
    R_(X, Y, TILE, TILE, hw.base); R_(X, Y, TILE, 2, hw.hi);
    for (let r = 0; r < 4; r++) { const y = Y + 2 + r * 3.5 | 0; R_(X, y + 3, TILE, 1, hw.line); for (let k = (r + s) % 2 ? 2 : 6; k < TILE; k += 8) R_(X + k, y, 1, 3, hw.line); }
    if (h === 2) R_(X + 9, Y + 6, 4, 2, shade(hw.base, .12));   // 偶爾一塊顏色不一樣的磚
    R_(X, Y + 15, TILE, 1, shade(hw.line, -.35));
  } else if (hw && hw.k === 'plaster') {                        // 灰泥：平平的牆面＋斑點，偶爾剝落露出裡面的磚
    R_(X, Y, TILE, TILE, hw.base); R_(X, Y, TILE, 2, hw.hi);
    g.fillStyle = shade(hw.base, -.12); for (let k = 0; k < 4; k++) g.fillRect(X + (h * 3 + k * 5) % 15, Y + 3 + (h + k * 4) % 10, 1, 1);
    if (h === 4 || h === 9) {                                   // 剝落：一小塊不規則的磚色＋一圈亮邊
      const px = X + 3 + h % 5, py = Y + 4 + h % 4;
      R_(px - 1, py - 1, 7, 6, shade(hw.base, .15)); R_(px, py, 5, 4, '#8a5a44'); R_(px + 5, py + 1, 1, 2, '#8a5a44'); R_(px, py + 2, 5, 1, '#5e3a2a');
    }
    R_(X, Y + 12, TILE, 3, 'rgba(60,46,28,.2)');                // 下緣被雨水濺髒
    R_(X, Y + 15, TILE, 1, shade(hw.base, -.55));
  } else if (hw && hw.k === 'white') {                          // 白牆：髒髒的白色＋往下流的雨痕
    R_(X, Y, TILE, TILE, hw.base); R_(X, Y, TILE, 2, hw.hi);
    g.fillStyle = 'rgba(70,66,56,.22)';
    g.fillRect(X + 2 + h % 5, Y + 2, 1, 4 + h % 6); g.fillRect(X + 9 + h % 4, Y + 2, 1, 2 + (h * 3) % 8); if (h % 3 === 0) g.fillRect(X + 13, Y + 2, 1, 9);
    R_(X, Y + 11, TILE, 4, 'rgba(70,66,56,.18)');                // 下緣的污垢
    R_(X, Y + 15, TILE, 1, '#5a5850');
  } else if (hw && hw.k === 'siding') {                         // 橫木板：一條條橫的油漆木板，偶爾掉漆露出木頭
    R_(X, Y, TILE, TILE, hw.base);
    for (let y = 0; y < 15; y += 4) { R_(X, Y + y, TILE, 1, shade(hw.base, .18)); R_(X, Y + y + 3, TILE, 1, shade(hw.base, -.28)); }
    if (h === 1 || h === 6) R_(X + 2 + h, Y + 5, 4, 2, '#7a6248');   // 掉漆
    R_(X, Y + 15, TILE, 1, shade(hw.base, -.6));
  } else if (mat === 1) {                                       // 磚：一排排錯開的磚塊，上面亮、下面一條陰影
    R_(X, Y, TILE, TILE, '#8a5a44'); R_(X, Y, TILE, 2, '#a8735a');
    for (let r = 0; r < 4; r++) { const y = Y + 2 + r * 3.5 | 0; R_(X, y + 3, TILE, 1, '#5e3a2a'); for (let k = (r + s) % 2 ? 2 : 6; k < TILE; k += 8) R_(X + k, y, 1, 3, '#5e3a2a'); }
    R_(X, Y + 15, TILE, 1, '#3a2418');
  } else if (mat === 2) {                                       // 木板：直的木紋＋板縫
    R_(X, Y, TILE, TILE, '#6a4a2e'); R_(X, Y, TILE, 2, '#8a6440');
    for (let k = 3; k < TILE; k += 4) R_(X + k, Y + 2, 1, 13, '#4a321c');
    R_(X + 1 + (s % 3), Y + 6, 1, 3, '#7a5636'); R_(X, Y + 15, TILE, 1, '#2e2012');
  } else if (mat === 3) {                                       // 辦公室隔間板：淺灰、一塊一塊的接縫
    R_(X, Y, TILE, TILE, '#8a8e96'); R_(X, Y, TILE, 2, '#a8acb4'); R_(X + 7, Y + 2, 1, 13, '#6a6e76'); R_(X, Y + 15, TILE, 1, '#4a4e56');
  } else if (mat === 4 || mat === 5) {                          // 第 160 項：倉庫的鐵皮牆（4 外牆：深灰、5 管理室隔間：淺一點）——直紋、下緣一排鏽、偶爾凹一塊
    const base = mat === 4 ? '#6a7074' : '#8a9094';
    R_(X, Y, TILE, TILE, base); R_(X, Y, TILE, 2, shade(base, .25));
    for (let k = 1; k < TILE; k += 3) { R_(X + k, Y + 2, 1, 13, shade(base, .12)); R_(X + k + 1, Y + 2, 1, 13, shade(base, -.2)); }
    R_(X, Y + 12, TILE, 3, 'rgba(130,62,24,.55)'); R_(X + (s * 5) % 12, Y + 9, 3, 3, 'rgba(130,62,24,.4)');   // 下緣的鏽
    if (s % 7 === 0) R_(X + 4, Y + 4, 6, 4, 'rgba(0,0,0,.18)');                                              // 凹陷
    R_(X, Y + 15, TILE, 1, '#2a2c2e');
  } else {                                                    // 水泥（原本的樣子）
    R_(X, Y, TILE, TILE, '#54545e'); R_(X, Y, TILE, 3, '#6f6f7b');
    g.fillStyle = '#44444d'; g.fillRect(X, Y + 9, TILE, 1); g.fillRect(X + (s % 2 ? 4 : 11), Y + 3, 1, 6); g.fillRect(X + (s % 2 ? 11 : 4), Y + 10, 1, 6);
    R_(X, Y + 15, TILE, 1, '#2c2c33');
  }
}
// 窗戶：牆的底色＋窗框＋玻璃；兩格相連時外框連成一個（相連那邊不畫框），中間只剩一根細窗櫺，反光只畫在第一格（看起來是一整片）
// horiz：窗戶在橫的牆上（左右相連）；pL/pR/pU/pD：左右上下是不是也是窗戶
function winTile(g, X, Y, mat, horiz, pL, pR, pU, pD) {
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  wallTile(g, X, Y, mat, 0);
  if (horiz) {
    const x0 = X + (pL ? 0 : 2), x1 = X + TILE - (pR ? 0 : 2);
    R_(x0, Y + 3, x1 - x0, 10, '#3a4048'); R_(x0 + (pL ? 0 : 1), Y + 4, x1 - x0 - (pL ? 0 : 1) - (pR ? 0 : 1), 8, '#7ab8d8');
    if (pL) R_(X, Y + 4, 1, 8, '#4a5058');                     // 中間的細窗櫺
    if (!pL) { R_(x0 + 2, Y + 5, 4, 1, '#d8f0ff'); R_(x0 + 2, Y + 6, 1, 2, '#d8f0ff'); }   // 反光（只在第一格）
    if (!pL && !pR) R_(X + 7, Y + 4, 1, 8, '#3a4048');
    if (mat >= 26) { const gx = x0 + (pL ? 0 : 1); winDamage(g, X, Y, (mat - 10) >> 4, gx, Y + 4, x1 - (pR ? 0 : 1) - gx, 8); }   // 第 226 項
  } else {
    const y0 = Y + (pU ? 0 : 2), y1 = Y + TILE - (pD ? 0 : 2);
    R_(X + 3, y0, 10, y1 - y0, '#3a4048'); R_(X + 4, y0 + (pU ? 0 : 1), 8, y1 - y0 - (pU ? 0 : 1) - (pD ? 0 : 1), '#7ab8d8');
    if (pU) R_(X + 4, Y, 8, 1, '#4a5058');
    if (!pU) { R_(X + 5, y0 + 2, 1, 4, '#d8f0ff'); R_(X + 6, y0 + 2, 2, 1, '#d8f0ff'); }
    if (!pU && !pD) R_(X + 4, Y + 7, 8, 1, '#3a4048');
    if (mat >= 26) { const gy = y0 + (pU ? 0 : 1); winDamage(g, X, Y, (mat - 10) >> 4, X + 4, gy, 8, y1 - (pD ? 0 : 1) - gy); }   // 第 226 項
  }
}
// 二樓的樣子（每棟畫一次存起來）：地板、外牆、窗戶、家具、樓梯；外圍一圈陰影表示「比較高」
function makeUpperCanvas(b) {
  const up = b.up, c = document.createElement('canvas'); c.width = b.w * TILE; c.height = b.h * TILE;
  let g = c.getContext('2d'); const R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const mainG = g, fL = document.createElement('canvas'); fL.width = c.width; fL.height = c.height;   // 第 168 項：家具另外畫在一張圖層上，描黑邊
  const fctx2 = fL.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const v = up.t[y * b.w + x], X = x * TILE, Y = y * TILE;
    if (up.furn[y * b.w + x] === FURN.STAIR_WALL_1) {                      // 第一段樓梯的上方（二樓看）：粉刷的室內牆
      drawStairWall(g, X, Y, y + b.y - up.well.r0 - 1, x + b.x - up.well.c0, b, 1);
      continue;
    }
    const mat = b.type === 'house' ? houseWallMat(b, x === 0 || y === 0 || x === b.w - 1 || y === b.h - 1) : b.type === 'cabin' ? 2 : 0;   // 二樓的牆也跟著建築的材質（第 146 項；第 225 項：民房有好幾種外牆）
    if (v === T_WALL) { wallTile(g, X, Y, mat, x + y); continue; }
    if (up.furn[y * b.w + x] === FURN.STAIR_RAIL) { drawStairTile(g, X, Y, FURN.STAIR_RAIL); continue; }   // 樓梯井（欄杆）
    if (v === T_WIN) {                                        // 窗戶：兩格相連畫成一整片（第 145 項）
      const isW = (dx, dy) => x + dx >= 0 && x + dx < b.w && y + dy >= 0 && y + dy < b.h && up.t[(y + dy) * b.w + x + dx] === T_WIN;
      winTile(g, X, Y, mat, y === 0 || y === b.h - 1, isW(-1, 0), isW(1, 0), isW(0, -1), isW(0, 1));
      continue;
    }
    // 地板：辦公室是灰藍色地毯、超市二樓（倉庫）是水泥地、民房是木地板
    const [fl, fd] = b.type === 'office' ? ['#465264', '#3e4858'] : b.type === 'market' ? ['#6e6e68', '#62625c'] : b.type === 'police' ? ['#5e6670', '#4e5660'] : ['#5a4530', '#4b3926'];
    R_(X, Y, TILE, TILE, fl);
    for (let k = 0; k < 4; k++) { g.fillStyle = fd; g.fillRect(X + rnd(16), Y + rnd(16), 1, 1); }
    if (v === T_STAIR) drawStairTile(g, X, Y, up.furn[y * b.w + x] || 33, y + b.y - up.well.r0 - 1);
    if (v === T_FURN) {
      g = fctx2;
      if (up.furn[y * b.w + x] === FURN.DESK) { R_(X, Y + 2, TILE, 12, '#6b5136'); R_(X, Y + 2, TILE, 2, '#7f6242'); }   // 辦公桌
      else if (up.furn[y * b.w + x] === FURN.BED) { R_(X, Y + 1, TILE, 14, '#3e5a8a'); R_(X, Y + 11, TILE, 4, '#30486e'); R_(X + 2, Y + 3, 5, 5, '#f0ece0'); }   // 床（第 170 項：不畫深色床架）
      else if (up.furn[y * b.w + x] === FURN.BUNK) drawBunk(g, X, Y, !(x > 0 && up.furn[y * b.w + x - 1] === FURN.BUNK));   // 警察宿舍的上下鋪
      else { R_(X, Y + 2, TILE, 12, '#2c3036'); R_(X, Y + 2, TILE, 2, '#4a5058'); R_(X + 2, Y + 5, 5, 6, '#8a6236'); R_(X + 9, Y + 5, 5, 6, '#7a5a30'); }   // 倉庫貨架＋紙箱
      g = mainG;
    }
  }
  outlineLayer(fL, OUTLINE_BLOCK); g.drawImage(fL, 0, 0); up.furnL = fL;   // 第 168 項：家具描黑邊（每一幀蓋在角色前面的小圖也從這張剪）
  drawRails(g, up.well, b.x * TILE, b.y * TILE);              // 樓梯間的扶手（二樓這邊也看得到）
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2);
  return c;
}
// 二樓、地下室裡「比一格高」的家具（會凸出到上面那格）：上下鋪、地下室的鐵架子——抽成函式，每一幀蓋在角色前面時也用得到（第 166 項）
function drawBunk(g, X, Y, L1) {                              // 警察宿舍的上下鋪：鐵架＋上下兩層床墊（上層比較亮、比較高）
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  R_(X, Y + 7, TILE, 8, '#3a4a5e'); R_(X, Y + 7, TILE, 1, '#5a6a7e');                                    // 下層（第 170 項：不畫外面那圈深色鐵框）
  R_(X, Y - 3, TILE, 7, '#4e6078'); R_(X, Y - 3, TILE, 1, '#7a8aa0'); R_(X, Y + 4, TILE, 2, '#2a2c30');      // 上層（比較高）
  if (L1) { R_(X + 2, Y - 2, 5, 4, '#e8e4d8'); R_(X + 2, Y + 8, 5, 4, '#d8d4c8'); R_(X, Y - 4, 1, 19, '#6a6e74'); } else R_(X + 15, Y - 4, 1, 19, '#6a6e74');   // 枕頭、鐵柱
}
function drawBShelf(g, X, Y) {                                // 地下室儲藏室的鐵架子＋證物盒
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  R_(X, Y - 4, TILE, 18, '#1c1e22'); R_(X + 1, Y - 3, 14, 15, '#3a3e44'); for (const ry of [0, 6]) { R_(X + 2, Y + ry - 2, 5, 5, '#8a8e94'); R_(X + 8, Y + ry - 2, 6, 5, '#b8a888'); }
}
// 某一層（二樓／地下室）會凸出的家具，各畫一張小圖（第一次用到時才做）
function floorOver(b) {
  if (b.up.over) return b.up.over;
  if (!b.up.cv) b.up.cv = b.basement ? makeBasementCanvas(b) : makeUpperCanvas(b);   // 要先有這一層的家具圖層（描好邊）
  const out = [], L = b.up.furnL;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, f = b.up.furn[i]; if (b.up.t[i] !== T_FURN) continue;
    const bunk = !b.basement && f === FURN.BUNK, shelf = b.basement && f === FURN.SHELF;
    if (!bunk && !shelf) continue;                            // 其他二樓、地下室的家具都畫在格子裡面、而且很矮，不用
    const X = (b.x + x) * TILE, Y = (b.y + y) * TILE, lx = x * TILE, ly = y * TILE, cv = document.createElement('canvas'); cv.width = TILE + 2; cv.height = TILE + 12;
    cv.getContext('2d').drawImage(L, lx - 1, ly - 12, TILE + 2, TILE + 12, 0, 0, TILE + 2, TILE + 12);   // 從描好邊的家具圖層剪下來（第 168 項）
    out.push({ X, Y, cv });
  }
  return b.up.over = out;
}
// ---- 第 157 項：地下室拘留室的樣子（每間地下室畫一次存起來；牢門被撬開時重畫）----
// 外面是實心的土（黑）；牆是潮濕的灰色水泥；地板是暗暗的水泥、有水漬；鐵欄杆、牢門；床板、偵訊室的桌椅、鐵架子；天花板的日光燈座
function makeBasementCanvas(b) {
  const up = b.up, c = document.createElement('canvas'); c.width = b.w * TILE; c.height = b.h * TILE;
  let g = c.getContext('2d'); const R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const mainG = g, fL = document.createElement('canvas'); fL.width = c.width; fL.height = c.height;   // 第 168 項：家具另外畫、描黑邊
  const fctx2 = fL.getContext('2d', { willReadFrequently: true });
  const T = (x, y) => x < 0 || y < 0 || x >= b.w || y >= b.h ? T_WALL : up.t[y * b.w + x], F = (x, y) => up.furn[y * b.w + x];
  const open = (x, y) => T(x, y) !== T_WALL;
  let seed = b.x * 31 + b.y * 7 + 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const floor = (X, Y) => {
    R_(X, Y, TILE, TILE, '#3a3c3e');
    for (let k = 0; k < 6; k++) { g.fillStyle = rand() < .5 ? '#424446' : '#323436'; g.fillRect(X + (rand() * 16 | 0), Y + (rand() * 16 | 0), 1, 1); }
    if (rand() < .12) { g.fillStyle = 'rgba(20,30,34,.35)'; g.beginPath(); g.ellipse(X + 8, Y + 8, 3 + rand() * 5, 2 + rand() * 3, 0, 0, 7); g.fill(); }   // 水漬
    if (rand() < .08) { g.fillStyle = 'rgba(15,15,15,.5)'; for (let k = 0; k < 8; k++) g.fillRect(X + 2 + k + (rand() * 2 | 0), Y + 4 + (rand() * 8 | 0), 1, 1); }   // 裂縫
  };
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const v = T(x, y), f = F(x, y), X = x * TILE, Y = y * TILE;
    if (v === T_WALL && f === FURN.STAIR_WALL_1) {                                    // 第 167 項：第一段樓梯的下面（地下室走不到）＝室內牆（地下室比較暗的水泥色）＋「1F 出口」指示牌
      drawStairWall(g, X, Y, y + b.y - up.well.r0 - 1, x + b.x - up.well.c0, b, 1, { sign: '1F', col: '#8a8e94' });
      continue;
    }
    if (v === T_WALL) {
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => open(x + dx, y + dy))) {
        R_(X, Y, TILE, TILE, '#4a4c50'); R_(X, Y, TILE, 3, '#5a5c62'); R_(X, Y + 13, TILE, 3, '#2a2c2e');   // 潮濕的水泥牆
        for (let k = 0; k < 3; k++) R_(X + (rand() * 14 | 0), Y + 4 + (rand() * 8 | 0), 1, 2 + (rand() * 4 | 0), 'rgba(20,24,26,.4)');   // 水痕
      } else { R_(X, Y, TILE, TILE, '#34343a'); R_(X, Y + 15, TILE, 1, '#2c2c32'); if (rand() < .3) R_(X + (rand() * 14 | 0), Y + (rand() * 14 | 0), 2, 1, '#2a2a30'); }   // 實心的土：深灰色（第 165 項，和建築外牆頂部差不多，不用純黑）
      continue;
    }
    if (v === T_STAIR) { R_(X, Y, TILE, TILE, '#1e1b17'); drawStairTile(g, X, Y, f || 33, y + b.y - up.well.r0 - 1); continue; }
    floor(X, Y);
    if (v === T_WIN || f === FURN.CELL_DOOR_OPEN) {                                     // 鐵欄杆、牢門
      if (f === FURN.CELL_DOOR_OPEN) {                                                  // 打開的牢門：門片往牆邊轉開
        R_(X, Y + 6, 2, 10, '#2a2c30'); for (let k = 0; k < 3; k++) R_(X - 1 + k * 0, Y + 6 + k * 3, 3, 1, '#4a4e54');
        R_(X + 14, Y, 2, TILE, '#2a2c30');
        continue;
      }
      R_(X, Y + 1, TILE, 2, '#3a3e44'); R_(X, Y + 13, TILE, 2, '#2a2c30');                                        // 上下的橫桿
      for (let k = 1; k < TILE; k += 3) { R_(X + k, Y + 1, 1, 14, '#22252a'); R_(X + k, Y + 1, 1, 1, '#7a7e86'); }   // 一根一根的鐵條
      if (f === FURN.CELL_DOOR_LOCKED) { R_(X + 5, Y + 6, 6, 5, '#5a5e62'); R_(X + 7, Y + 7, 2, 3, '#c9a040'); R_(X + 5, Y + 6, 6, 1, '#8a8e94'); }   // 鎖住的牢門：門鎖
      continue;
    }
    if (v === T_FURN) {
      g = fctx2;
      if (f === FURN.CELL_BED) { R_(X + 1, Y + 3, 14, 8, '#6a6250'); R_(X + 1, Y + 3, 14, 1, '#8a826a'); R_(X + 1, Y + 11, 14, 1, '#4a4438'); R_(X + 3, Y + 12, 2, 3, '#1a1a1c'); R_(X + 11, Y + 12, 2, 3, '#1a1a1c'); }   // 床板（第 170 項：不畫深色外框）
      else if (f === FURN.LONG_TABLE || f === FURN.DESK) { R_(X, Y + 2, TILE, 10, '#5a5a5e'); R_(X, Y + 2, TILE, 2, '#7a7a80'); R_(X, Y + 12, TILE, 2, '#3a3a3e'); if (f === FURN.DESK) R_(X + 4, Y + 4, 6, 4, '#e8e4d8'); }   // 偵訊桌、值班桌（鐵桌）
      else if (f === FURN.CHAIR) { R_(X + 4, Y + 3, 8, 9, '#2a2c30'); R_(X + 5, Y + 4, 6, 5, '#4a4e54'); }   // 椅子
      else drawBShelf(g, X, Y);                                       // 鐵架子＋證物盒
      g = mainG;
    }
  }
  outlineLayer(fL, OUTLINE_BLOCK); g.drawImage(fL, 0, 0); up.furnL = fL;   // 第 168 項
  for (const l of b.lights || []) { const lx = l.x - b.x * TILE, ly = l.y - b.y * TILE; R_(lx - 7, ly - 14, 14, 3, '#2a2c2e'); R_(lx - 6, ly - 13, 12, 1, l.mode === 'off' ? '#4a4e50' : '#dfe8e8'); }   // 天花板的日光燈座
  drawRails(g, up.well, b.x * TILE, b.y * TILE);
  return c;
}
// ---- 自然地面（第 111 項）----
// 草地、泥土、院子這些「自然的地面」：① 大塊的深淺斑塊（不會整片同一個顏色）② 兩種地面交界的地方做成不規則的鋸齒、顏色混在一起
// ③ 決定雜草、小花、落葉、蕨類放在哪裡（M.deco，每一幀另外畫，才會隨風搖擺；不擋移動、子彈、視線）
// 馬路、人行道、停車場、水泥地是人造的，邊緣維持整齊
const NATURAL_ZONE = new Set([2, 3, 4, 7, 9]);                  // 院子／空地、公園草地、公園步道、工地泥土
function naturalGround(g, M, town, GROUND) {
  const W = M.w, H = M.h;
  const outdoorG = i => M.t[i] !== T_WALL && M.t[i] !== T_FLOOR && M.t[i] !== T_STAIR && M.t[i] !== T_WIN && M.fst[i] === 255;
  const nat = i => outdoorG(i) && (!town || NATURAL_ZONE.has(M.zone[i]));
  const pal = i => GROUND[town ? M.zone[i] : 0];
  // ① 深淺斑塊：每 3 格一個隨機值，中間平滑內插（value noise），以 8 像素為一小塊上色
  const NS = 3 * TILE, gw = Math.ceil(W * TILE / NS) + 2, gh = Math.ceil(H * TILE / NS) + 2, grid = new Float32Array(gw * gh).map(() => Math.random() * 2 - 1);
  const noise = (px, py) => {
    const fx = px / NS, fy = py / NS, x0 = Math.floor(fx), y0 = Math.floor(fy), sx = fx - x0, sy = fy - y0;
    const sm = t => t * t * (3 - 2 * t), a = sm(sx), b = sm(sy), G = (x, y) => grid[y * gw + x];
    return (G(x0, y0) * (1 - a) + G(x0 + 1, y0) * a) * (1 - b) + (G(x0, y0 + 1) * (1 - a) + G(x0 + 1, y0 + 1) * a) * b;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!nat(y * W + x)) continue;
    for (let sy = 0; sy < TILE; sy += 8) for (let sx = 0; sx < TILE; sx += 8) {
      const n = noise(x * TILE + sx + 4, y * TILE + sy + 4);
      if (Math.abs(n) < .15) continue;
      g.fillStyle = n > 0 ? `rgba(255,255,210,${(n * .07).toFixed(3)})` : `rgba(0,0,0,${(-n * .12).toFixed(3)})`;
      g.fillRect(x * TILE + sx, y * TILE + sy, 8, 8);
    }
  }
  // ② 交界：兩格自然地面、種類不同 → 沿著交界每一行（列）往對方那格伸進 1～4 像素（隨機漫步，看起來像鋸齒），再撒一些對方顏色的小點
  if (town) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!nat(i)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const j = (y + dy) * W + x + dx; if (x + dx >= W || y + dy >= H || !nat(j) || M.zone[j] === M.zone[i]) continue;
      const A = pal(i), B = pal(j), X0 = (x + dx) * TILE, Y0 = (y + dy) * TILE;   // 交界線的位置
      let da = 5, db = 5;                                      // 第 115 項：過渡加寬到 3～8 像素
      for (let k = 0; k < TILE; k++) {
        da = clamp(da + rnd(3) - 1, 3, 8); db = clamp(db + rnd(3) - 1, 3, 8);
        g.fillStyle = A[0];                                    // A 的顏色伸進 B 那格
        if (dx) g.fillRect(X0, y * TILE + k, da, 1); else g.fillRect(x * TILE + k, Y0, 1, da);
        g.fillStyle = B[0];                                    // B 的顏色伸進 A 那格
        if (dx) g.fillRect(X0 - db, y * TILE + k, db, 1); else g.fillRect(x * TILE + k, Y0 - db, 1, db);
        for (let n = 0; n < 2; n++) if (Math.random() < .45) { // 混色的小點（更遠一點，範圍加大）
          g.fillStyle = Math.random() < .5 ? A[1] : B[1];
          const o = rnd(20) - 10;
          if (dx) g.fillRect(X0 + o, y * TILE + k, 1, 1); else g.fillRect(x * TILE + k, Y0 + o, 1, 1);
        }
      }
    }
  }
  // ③ 地面裝飾放在哪：依地面種類、旁邊有沒有樹決定機率
  const rows = Array.from({ length: H }, () => []);
  const nearTree = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => M.t[(y + b) * W + x + a] === T_TREE);
  const add = (x, y, k) => rows[y].push({ x: x * TILE + 2 + rnd(12), y: y * TILE + 3 + rnd(12), k, c: rnd(3), ph: Math.random() * 6.28 });
  const fdist = forestDist(M);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (M.t[i] !== T_G || M.fst[i] !== 255) continue;
    const z = town ? M.zone[i] : -1, P = Math.random;
    if (nearTree(x, y) && P() < .55) for (let n = ri(1, 3); n > 0; n--) add(x, y, 'leaf');   // 樹下的落葉
    // 第 233 項：森林邊緣 1～3 格（馬路、人行道、步道、工地除外）：越靠近森林，高草、蕨類、小樹苗、落葉越多
    const fe = fdist[i]; if (fe >= 1 && fe <= 3 && ![0, 1, 4, 7].includes(z)) {
      const f = [0, 1, .5, .2][fe];
      if (P() < .6 * f) add(x, y, 'tall'); if (P() < .4 * f) add(x, y, 'tall');
      if (P() < .4 * f) add(x, y, 'fern');
      if (P() < .14 * f) add(x, y, 'sapling');
      if (P() < .6 * f) for (let n = ri(1, 2); n > 0; n--) add(x, y, 'leaf');
    }
    if (!town) { if (P() < .35) add(x, y, 'tuft'); if (P() < .12) add(x, y, 'fern'); if (P() < .03) add(x, y, 'flower'); continue; }   // 林場
    if (z === 3) { if (P() < .5) add(x, y, 'tuft'); if (P() < .25) add(x, y, 'flower'); if (P() < .25) add(x, y, 'flower'); }   // 公園草地
    else if (z === 2) { if (P() < .3) add(x, y, 'tuft'); if (P() < .07) add(x, y, 'flower'); if (P() < .05) add(x, y, 'leaf'); }   // 院子、空地
    else if (z === 4) { if (P() < .05) add(x, y, 'tuft'); }                                // 公園步道
    else if (z === 7) { if (P() < .1) add(x, y, 'dry'); }                                  // 工地泥土：乾枯的雜草
    else if (z === 0 || z === 1) { if (P() < .025) add(x, y, 'weed'); }                    // 馬路、人行道的裂縫：小雜草
  }
  M.deco = rows;
}
// ---- 廢棄車（第 125、131 項）----
// 像從斜上方看：上面是引擎蓋／車頂／後車廂，中間一圈車窗，下面是朝南的車身側面＋輪胎。車頂比車身高（往上多畫 6 像素）
// 每台車先畫成一張小圖（存起來）：地圖上畫一次；角色站在車子北邊、身體和車子重疊時，每一幀再把車子蓋在角色上面（看起來在車後）
const CAR_COL = [['#6e3527', '#86452f'], ['#2e4e7a', '#46669a'], ['#b8b8b0', '#d8d8d0'], ['#55595e', '#6e7278'], ['#3e5e3a', '#56784e']];
const CAR_OX = 1, CAR_OY = 7;                                  // 小圖相對於車子左上角格子的偏移（往上多 7 像素給車頂）
function carSprite(c) {
  if (c.cv) return c.cv;
  const cv = document.createElement('canvas'); cv.width = 34; cv.height = 24;
  const g = cv.getContext('2d'), X = CAR_OX, Y = CAR_OY, [body, light] = c.police ? ['#d8dadc', '#f4f6f8'] : CAR_COL[c.col], front = c.dir > 0;   // 警車：白色車身（下面再塗黑色車門、車頂警示燈）
  const R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const FR = (v, y, w, h, col) => R_(front ? X + v : X + 32 - v - w, y, w, h, col);   // 以「車頭朝右」來寫座標，朝左就左右翻過來
  const side = shade(body, -.32), dark = shade(body, -.5), broken = (c.x * 3 + c.y * 5) % 4 === 0;
  let seed = c.x * 131 + c.y * 71 + 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  R_(X + 2, Y + 13, 29, 3, 'rgba(0,0,0,.45)');                                   // 影子
  R_(X + 1, Y + 1, 30, 13, '#141414'); FR(8, Y - 6, 16, 8, '#141414');           // 外框（車身＋車頂）
  FR(2, Y + 2, 28, 5, body); FR(2, Y + 2, 28, 1, light);                         // 後車廂、引擎蓋（上面）
  FR(2, Y + 7, 28, 6, side); FR(2, Y + 7, 28, 1, shade(body, -.12));             // 車身側面（朝南、比較暗）＋腰線
  FR(9, Y - 5, 13, 3, light); FR(10, Y - 5, 11, 1, shade(body, .35));            // 車頂（比較高、亮）
  FR(9, Y - 2, 13, 4, broken ? '#14181c' : '#2a3844');                          // 車窗那一圈（側窗）
  FR(10, Y - 2, 4, 1, '#5a7a90'); FR(15, Y - 2, 1, 4, side);                     // 側窗反光、中柱
  FR(21, Y - 4, 3, 7, broken ? '#14181c' : '#2e3e4a'); FR(22, Y - 3, 1, 2, '#7aa0b8');   // 前擋風玻璃（斜的、有反光）
  FR(7, Y - 3, 2, 5, '#26323a');                                                 // 後擋風玻璃
  if (broken) { FR(11, Y - 1, 1, 2, '#8a9aa8'); FR(22, Y, 1, 1, '#8a9aa8'); FR(17, Y - 2, 1, 1, '#8a9aa8'); }   // 破掉的玻璃（裂痕）
  FR(15, Y + 7, 1, 6, dark); FR(16, Y + 9, 2, 1, '#b0b0b0'); FR(11, Y + 9, 2, 1, '#b0b0b0');   // 車門縫、門把
  FR(4, Y + 11, 5, 4, '#121212'); FR(22, Y + 11, 5, 4, '#121212');               // 輪胎（露在車身下面）
  FR(5, Y + 12, 3, 1, '#3a3a3a'); FR(23, Y + 12, 3, 1, '#3a3a3a');
  FR(29, Y + 3, 1, 2, '#f0e8b0'); FR(29, Y + 8, 1, 2, '#f0e8b0');                // 車頭燈
  FR(2, Y + 3, 1, 2, '#a02020'); FR(2, Y + 8, 1, 2, '#a02020');                  // 車尾燈
  FR(25, Y + 3, 3, 1, shade(body, -.15));                                        // 引擎蓋的線
  for (let k = 0; k < 4; k++) { g.fillStyle = '#4a2418'; g.fillRect(front ? X + 3 + (rand() * 26 | 0) : X + 28 - (rand() * 26 | 0), Y + 2 + (rand() * 10 | 0), 1, 1); }   // 鏽斑
  if (c.police) {                                                                // 第 157 項：警車——黑色的車門、白字、車頂紅藍警示燈
    FR(9, Y + 7, 14, 6, '#1a1c20'); FR(9, Y + 7, 14, 1, '#3a3c40'); FR(11, Y + 9, 8, 1, '#e8e8e8');
    FR(12, Y - 7, 3, 2, '#7a1a1a'); FR(15, Y - 7, 3, 2, '#1a2a7a'); FR(12, Y - 7, 6, 1, 'rgba(255,255,255,.25)');
  }
  return c.cv = cv;
}
// ---- 公車、貨車（第 141 項）：橫的或直的，比汽車高（圖往上多畫 12 像素）----
const BUS_COL = [['#d8b030', '#f0d060'], ['#3a6aa8', '#5a8ac8'], ['#c8c8c0', '#e8e8e0'], ['#a83a2a', '#c85a44']];
const TRUCK_COL = [['#e8e8e0', '#ffffff'], ['#5a6a3a', '#7a8a54'], ['#3a4a6a', '#5a6a8a'], ['#a8a090', '#c8c0b0']];
const BIG_UP = 12;                                             // 圖往上多畫幾像素（車子的高度）
// 倉庫的大貨櫃（第 158 項）：鐵皮有一條一條的直紋、頂面亮、朝南的那一面暗；鏽斑；門開著的那一頭是黑的＋往外打開的門板
const BOX_COL = ['#a8442e', '#2e5a8a', '#4a7a4a', '#8a8a84'];
function boxSprite(v, cv, g, X, Y, L, R) {
  const body = BOX_COL[v.col], top = shade(body, .18), side = shade(body, -.25), rib = shade(body, -.4);
  let seed = v.x * 53 + v.y * 17 + 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (!v.vert) {
    R(X + 2, Y + 13, L - 2, 3, 'rgba(0,0,0,.45)');                             // 影子
    R(X, Y - 11, L, 25, '#121212');
    R(X + 1, Y - 10, L - 2, 9, top); R(X + 1, Y - 10, L - 2, 1, shade(top, .2)); // 頂面
    for (let u = 4; u < L - 2; u += 8) R(X + u, Y - 9, 1, 7, shade(top, -.12));
    R(X + 1, Y - 1, L - 2, 14, body);                                           // 朝南的側面（直紋）
    for (let u = 3; u < L - 2; u += 3) R(X + u, Y - 1, 1, 14, rib);
    R(X + 1, Y - 1, L - 2, 1, shade(body, .15)); R(X + 1, Y + 11, L - 2, 2, side);
    const e = v.dir > 0 ? X + L - 4 : X + 1;                                    // 門那一頭：門把、鎖桿
    R(e, Y - 1, 3, 14, side); R(e + 1, Y + 1, 1, 10, '#c0c0c0');
    if (v.open) { R(v.dir > 0 ? X + L - 2 : X, Y - 10, 2, 23, '#0a0a0c'); }
  } else {
    R(X + 2, Y + L - 2, 14, 3, 'rgba(0,0,0,.45)');
    R(X, Y - 11, 16, L + 11, '#121212');
    R(X + 1, Y - 10, 14, L - 3, top); R(X + 1, Y - 10, 1, L - 3, shade(top, .2));
    for (let u = -6; u < L - 14; u += 8) R(X + 2, Y + u, 12, 1, shade(top, -.12));
    R(X + 1, Y + L - 13, 14, 12, body);                                          // 朝南的那一頭（門）
    for (let u = 3; u < 15; u += 3) R(X + u, Y + L - 13, 1, 12, rib);
    R(X + 7, Y + L - 13, 1, 12, '#1a1a1a'); R(X + 5, Y + L - 10, 1, 6, '#c0c0c0'); R(X + 9, Y + L - 10, 1, 6, '#c0c0c0');
    if (v.open && v.dir > 0) R(X + 2, Y + L - 12, 12, 10, '#0a0a0c');
  }
  for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(90,40,20,.6)'; g.fillRect(X + 2 + (rand() * ((v.vert ? 14 : L) - 4) | 0), Y - 8 + (rand() * ((v.vert ? L : 24) - 4) | 0), 1 + (rand() * 2 | 0), 1); }   // 鏽斑
  return cv;
}
function bigSprite(v) {
  if (v.cv) return v.cv;
  const L = v.len * TILE, W = v.vert ? TILE : L, H = v.vert ? L : TILE;
  const cv = document.createElement('canvas'); cv.width = W + 2; cv.height = H + BIG_UP + 2;
  const g = cv.getContext('2d'), X = 1, Y = BIG_UP, R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  if (v.kind === 'box') return v.cv = boxSprite(v, cv, g, X, Y, L, R);   // 倉庫的大貨櫃（第 158 項）
  let [body, light] = (v.kind === 'bus' ? BUS_COL : TRUCK_COL)[v.col];
  if (v.burnt) { body = '#2e2824'; light = '#4a3e36'; }
  const side = shade(body, -.3), glass = v.burnt ? '#0e0e10' : '#2a3a48', f = v.dir > 0;
  let seed = v.x * 97 + v.y * 31 + 3; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (!v.vert) {                                                // ---- 橫的：看得到車頂、一整排車窗、朝南的車身側面 ----
    const FR = (u, y, w, h, c) => R(f ? X + u : X + L - u - w, y, w, h, c);   // 以「車頭朝右」寫座標
    R(X + 2, Y + 13, L - 2, 3, 'rgba(0,0,0,.45)');                           // 影子
    if (v.kind === 'bus') {
      R(X, Y - 11, L, 25, '#121212');                                          // 外框
      FR(1, Y - 10, L - 2, 6, light); FR(4, Y - 10, L - 8, 1, shade(light, .3));   // 車頂
      for (const u of [10, 30, 46]) FR(u, Y - 9, 8, 3, shade(light, -.15));      // 車頂的冷氣、通風口
      FR(1, Y - 4, L - 2, 6, glass);                                           // 一整排車窗
      for (let u = 6; u < L - 4; u += 7) FR(u, Y - 4, 1, 6, side);             // 窗框
      if (!v.burnt) for (let u = 3; u < L - 8; u += 14) FR(u, Y - 4, 3, 1, '#6a8aa0');   // 反光
      FR(1, Y + 2, L - 2, 11, body); FR(1, Y + 2, L - 2, 1, shade(body, .15)); FR(1, Y + 9, L - 2, 2, side);   // 車身＋下面的色帶
      FR(L - 14, Y + 2, 6, 10, '#1a1e22'); FR(L - 11, Y + 2, 1, 10, '#3a3e44');   // 車門（靠車頭）
      FR(L - 3, Y - 4, 2, 8, glass); FR(L - 6, Y - 10, 5, 3, v.burnt ? '#2a2a2a' : '#f0a020');   // 前擋風玻璃、路線牌
      FR(L - 2, Y + 8, 1, 2, '#f0e8b0'); FR(1, Y + 8, 1, 2, '#a02020');       // 車燈
      for (const u of [8, L - 22]) { FR(u, Y + 11, 7, 4, '#101010'); FR(u + 2, Y + 12, 3, 1, '#3a3a3a'); }   // 輪胎
    } else {
      R(X, Y - 11, L, 25, '#121212');
      // 第 198 項：車頭比貨櫃矮，車頭上方那塊原本留著黑色外框（看起來像一塊黑色方塊）→ 挖成透明，外框只沿著車頭頂的形狀
      g.clearRect(f ? X + 34 : X + L - 34 - 14, Y - 11, 14, 7);
      FR(1, Y - 10, 32, 6, light); FR(1, Y - 10, 32, 1, shade(light, .2));    // 貨櫃頂（比較高）
      FR(1, Y - 4, 32, 17, body); FR(1, Y - 4, 32, 1, shade(body, -.2));      // 貨櫃側面
      FR(4, Y + 1, 26, 3, v.burnt ? '#3a2a22' : shade(body, -.35)); FR(4, Y + 5, 18, 1, shade(body, -.2));   // 側面的色帶、字
      FR(34, Y - 3, 13, 5, shade(light, -.05));                              // 車頭頂
      FR(35, Y + 2, 11, 4, glass); FR(44, Y + 2, 2, 4, glass);                // 車窗
      FR(34, Y + 6, 13, 7, side); FR(46, Y + 8, 1, 2, '#f0e8b0');            // 車頭側面、車燈
      if (v.open) { FR(0, Y - 4, 2, 17, '#0c0c0e'); FR(-4, Y - 3, 4, 15, body); FR(-4, Y - 3, 1, 15, shade(body, .2)); }   // 後門打開
      for (const u of [5, 20, 38]) { FR(u, Y + 11, 6, 4, '#101010'); FR(u + 2, Y + 12, 2, 1, '#3a3a3a'); }
    }
  } else {                                                      // ---- 直的：看得到長長的車頂＋朝南的那一面（車頭或車尾）----
    const front = f;                                            // 車頭朝下（南）＝看得到擋風玻璃
    R(X + 2, Y + L - 2, 14, 3, 'rgba(0,0,0,.45)');
    R(X, Y - 11, 16, L + 11, '#121212');
    if (v.kind === 'bus') {
      R(X + 1, Y - 10, 14, L - 3, light); R(X + 1, Y - 10, 1, L - 3, shade(light, .25));   // 車頂
      R(X + 1, Y - 10, 2, L - 3, glass); R(X + 13, Y - 10, 2, L - 3, glass);                // 兩側一排車窗（從上面看到一點點）
      for (let u = -6; u < L - 14; u += 7) { R(X + 1, Y + u, 2, 1, side); R(X + 13, Y + u, 2, 1, side); }
      for (const u of [4, 22, 40]) R(X + 4, Y + u, 8, 6, shade(light, -.15));             // 冷氣
      R(X + 1, Y + L - 13, 14, 12, body); R(X + 1, Y + L - 13, 14, 1, shade(body, .2));      // 朝南的那一面
      R(X + 2, Y + L - 12, 12, 5, glass);                                                   // 擋風玻璃／後窗
      if (front) R(X + 3, Y + L - 14, 10, 2, v.burnt ? '#2a2a2a' : '#f0a020');               // 路線牌
      R(X + 2, Y + L - 4, 2, 2, front ? '#f0e8b0' : '#a02020'); R(X + 12, Y + L - 4, 2, 2, front ? '#f0e8b0' : '#a02020');
    } else {
      const cabTop = front ? L - 16 : -10, boxTop = front ? -10 : 6;
      R(X + 1, Y + boxTop, 14, front ? L - 20 : L - 10, light); R(X + 1, Y + boxTop, 14, 1, shade(light, .2));   // 貨櫃頂
      R(X + 2, Y + boxTop + 4, 12, 2, shade(light, -.12)); R(X + 2, Y + boxTop + 16, 12, 2, shade(light, -.12));
      R(X + 1, Y + cabTop, 14, 8, shade(light, -.05));                                       // 車頭頂
      // 第 198 項：貨櫃和車頭中間原本露出一條黑色外框 → 補上顏色
      if (front) { R(X + 1, Y + 18, 14, cabTop - 18, body); R(X + 1, Y + 18, 14, 1, shade(body, -.2)); R(X + 1, Y + cabTop - 1, 14, 1, shade(body, -.35)); }   // 車頭在南邊：看得到比較高的貨櫃朝南那一面
      else R(X + 1, Y - 2, 14, boxTop + 2, shade(light, -.05));                              // 車頭在北邊：車頭頂延長到貨櫃
      R(X + 1, Y + L - 12, 14, 11, front ? side : body);                                     // 朝南的那一面
      if (front) { R(X + 2, Y + L - 11, 12, 4, glass); R(X + 2, Y + L - 4, 2, 2, '#f0e8b0'); R(X + 12, Y + L - 4, 2, 2, '#f0e8b0'); }
      else { R(X + 7, Y + L - 12, 1, 11, shade(body, -.3)); R(X + 2, Y + L - 4, 2, 2, '#a02020'); R(X + 12, Y + L - 4, 2, 2, '#a02020');
             if (v.open) { R(X + 2, Y + L - 11, 12, 9, '#0c0c0e'); R(X - 1, Y + L - 12, 3, 11, body); R(X + 14, Y + L - 12, 3, 11, body); } }   // 後門打開
    }
  }
  for (let k = 0; k < 8; k++) { g.fillStyle = v.burnt ? '#8a4a1a' : '#4a2418'; g.fillRect(X + 2 + (rand() * (W - 4) | 0), Y - 8 + (rand() * (H + 6) | 0), 1, 1); }   // 鏽斑
  return v.cv = cv;
}
// ---- 路燈（第 134 項）：更高的燈柱、上面左右兩支燈臂、兩盞燈（底座、燈柱反光、中間的裝飾環、燈罩＋暖黃色燈泡）----
// shadow：要不要畫地上的影子（地圖上畫一次就好；每一幀蓋在角色前面時不用再畫影子）
function drawLamp(g, l, shadow) {
  if (shadow) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(l.x - 5, l.y + 1, 11, 2); }   // 影子
  g.drawImage(lampSprite(), l.x - 13, l.y - 30);                                          // 第 168 項：描好深灰色邊的路燈
}
function drawLampBody(g, lx, ly) {                                                       // 路燈本體（畫在 (lx, ly) 這個位置）
  const l = { x: lx, y: ly };
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, top = l.y - 24;
  R_(l.x - 3, l.y - 2, 6, 4, '#2a2c30'); R_(l.x - 3, l.y - 2, 6, 1, '#55585e');          // 底座
  R_(l.x - 1, top, 3, l.y - top - 1, '#3a3c40'); R_(l.x - 1, top, 1, l.y - top - 1, '#5e6268');   // 燈柱（左邊反光）
  R_(l.x - 2, l.y - 12, 5, 2, '#2e3034'); R_(l.x - 2, l.y - 12, 5, 1, '#6a6e74');        // 中間的裝飾環
  R_(l.x - 2, top - 1, 5, 2, '#2e3034');                                                 // 柱頂
  for (const s of [-1, 1]) {                                                             // 左右兩支燈臂＋燈
    R_(l.x + (s < 0 ? -7 : 2), top, 6, 1, '#3a3c40'); R_(l.x + s * 7 - (s < 0 ? 0 : 1), top + 1, 1, 1, '#3a3c40');   // 燈臂（往外、末端往下彎）
    const hx = l.x + s * 7 - 2;
    R_(hx - 1, top + 2, 6, 2, '#2a2c30'); R_(hx - 1, top + 2, 6, 1, '#6a6e74');           // 燈罩
    R_(hx, top + 4, 4, 1, '#ffe8a0'); R_(hx + 1, top + 4, 1, 1, '#fff8d8');               // 燈泡（暖黃色＋反光）
  }
}
// 第 151 項：角色站在路燈北邊（後面）、身體和路燈重疊時，路燈每一幀再畫一次蓋在角色前面（不加碰撞，照樣可以穿過）
// ---- 第 185、199 項：公園入口的拱形名牌（架在兩根門柱頂端；不擋路、不擋子彈、不擋視線）----
// 名牌很高，角色從底下走過時要被它蓋住 → 每一幀畫在角色上面（和樹冠同一層）；主角站在底下時變半透明
function archRect(gt) {                                        // 名牌（含外框）在地圖上的範圍 [x, y, 寬, 高]
  const [ax, ay] = gt.p0, [bx, by] = gt.p1;
  if (ay === by) { const X0 = Math.min(ax, bx) * TILE + 3, X1 = Math.max(ax, bx) * TILE + 13, Yb = ay * TILE - 12; return [X0 - 1, Yb - 5, X1 - X0 + 2, 13]; }
  // 東、西邊的入口：名牌是一根南北向的橫樑，從北邊門柱的柱頭架到南邊門柱的柱頭（不再往下蓋住南邊的門柱）
  const Y0 = Math.min(ay, by) * TILE - 8, Y1 = Math.max(ay, by) * TILE - 9, Xb = ax * TILE + 5;
  return [Xb - 1, Y0 - 1, 8, Y1 - Y0 + 2];
}
function drawParkArches(p) {
  const R_ = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  for (const gt of M.parkGates || []) {
    const rc = archRect(gt);
    if (rc[0] > cam.x + VW || rc[0] + rc[2] < cam.x || rc[1] > cam.y + VH || rc[1] + rc[3] < cam.y) continue;
    // 主角的身體（約 13×24 像素）和名牌重疊 → 站在底下，名牌變半透明
    ctx.globalAlpha = !p.fl && rectHit(rc, [p.x - 7, p.y - 16, 14, 26]) ? .5 : 1;
    const [ax, ay] = gt.p0, [bx, by] = gt.p1;
    if (ay === by) {
      const X0 = Math.min(ax, bx) * TILE + 3, X1 = Math.max(ax, bx) * TILE + 13, Yb = ay * TILE - 12;
      R_(X0 - 1, Yb - 1, X1 - X0 + 2, 9, '#000');                                     // 外框
      R_(X0, Yb, X1 - X0, 7, '#2e5a34'); R_(X0, Yb, X1 - X0, 1, '#4e8a54'); R_(X0, Yb + 6, X1 - X0, 1, '#1e3a22');
      for (let xx = X0 + 4; xx < X1 - 3; xx += 6) R_(xx, Yb + 2, 1, 3, '#d8c890');    // 名牌上的字（遠看是一排小字）
      R_(((X0 + X1) >> 1) - 10, Yb - 5, 20, 5, '#000');                               // 中間拱起來的那塊（外框）
      R_(((X0 + X1) >> 1) - 9, Yb - 4, 18, 5, '#2e5a34'); R_(((X0 + X1) >> 1) - 9, Yb - 4, 18, 1, '#4e8a54');
    } else {
      const Y0 = Math.min(ay, by) * TILE - 8, Y1 = Math.max(ay, by) * TILE - 9, Xb = ax * TILE + 5;
      R_(Xb - 1, Y0 - 1, 8, Y1 - Y0 + 2, '#000');
      R_(Xb, Y0, 6, Y1 - Y0, '#2e5a34'); R_(Xb, Y0, 1, Y1 - Y0, '#4e8a54'); R_(Xb + 5, Y0, 1, Y1 - Y0, '#1e3a22');
      for (let yy = Y0 + 4; yy < Y1 - 3; yy += 6) R_(Xb + 2, yy, 2, 1, '#d8c890');   // 一排小字
    }
  }
  ctx.globalAlpha = 1;
}
function drawLampsOver(ents) {
  for (const l of M.lamps || []) {
    if (l.x < cam.x - 20 || l.x > cam.x + VW + 20 || l.y < cam.y - 10 || l.y - 30 > cam.y + VH) continue;
    if (lampBroken(l)) continue;                                                         // 倒在地上的不用
    if (ents.some(e => !e.fl && Math.abs(e.x - l.x) < 13 && e.y < l.y + 1 && e.y > l.y - 34)) drawLamp(ctx, l, false);
  }
}
// 角色（主角、看得到的怪物）站在車子北邊、身體和車子的圖重疊時：把車子再畫一次蓋在角色上面 → 看起來在車子後面
// ---- 第 164 項：車子的前後順序 ----
// vehBottom：這台車最南邊那一排（越大越前面）；vehRect：車子的圖在地圖上佔的範圍 [x, y, 寬, 高]
const vehBottom = v => v.kind ? (v.vert ? v.y + v.len - 1 : v.y) : v.y;
const vehRect = v => v.kind ? [v.x * TILE - 1, v.y * TILE - BIG_UP, (v.vert ? TILE : v.len * TILE) + 2, (v.vert ? v.len * TILE : TILE) + BIG_UP + 2]
                            : [v.x * TILE - CAR_OX, v.y * TILE - CAR_OY, 34, 24];
const vehiclesSorted = M => [...(M.cars || []), ...(M.bigCars || [])].sort((a, b) => vehBottom(a) - vehBottom(b));
const rectHit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
// 角色（主角、看得到的怪物）站在車子北邊、身體和車子的圖重疊時：把車子再畫一次蓋在角色上面 → 看起來在車子後面
// 重畫的車子前面（南邊）如果還有別台車和它重疊，那台也要一起照順序重畫，不然後面的車會蓋到前面的車
function drawCarsOver(ents) {
  if (!M.vehSorted) M.vehSorted = vehiclesSorted(M);
  const vis = M.vehSorted.filter(v => { const [x, y, w, h] = vehRect(v); return x < cam.x + VW && x + w > cam.x && y < cam.y + VH && y + h > cam.y && (v.kind || M.t[v.y * M.w + v.x] === T_CAR); });
  const redo = new Set();
  for (const v of vis) {
    const X = v.x * TILE, Y = v.y * TILE, w = v.kind && !v.vert ? v.len * TILE : v.kind ? TILE : 32, h = v.kind && v.vert ? v.len * TILE : TILE;
    const up = v.kind ? 30 : 26;
    if (ents.some(e => !e.fl && e.x > X - 8 && e.x < X + w + 8 && e.y < Y + h - (v.kind ? 10 : 8) && e.y > Y - up)) redo.add(v);
  }
  if (!redo.size) return;
  for (let pass = 0; pass < 2; pass++) for (const v of [...redo]) for (const o of vis)
    if (!redo.has(o) && vehBottom(o) > vehBottom(v) && rectHit(vehRect(o), vehRect(v))) redo.add(o);
  for (const v of vis) if (redo.has(v)) { const [x, y] = vehRect(v); ctx.drawImage(v.kind ? bigSprite(v) : carSprite(v), x, y); }   // vis 已經照南北排好
}
// 第 157 項：警車車頂還在閃的警示燈（紅藍輪流）
function drawPoliceLights() {
  const on = (performance.now() / 300 | 0) % 2;
  for (const c of M.cars || []) {
    if (!c.police || !c.flash || M.t[c.y * M.w + c.x] !== T_CAR) continue;
    const X = c.x * TILE - CAR_OX + CAR_OX, Y = c.y * TILE - CAR_OY + CAR_OY, f = c.dir > 0;
    if (X > cam.x + VW || X + 34 < cam.x || Y > cam.y + VH + 10 || Y + 16 < cam.y) continue;
    const lx = f ? X + 12 : X + 32 - 18;
    ctx.fillStyle = on ? '#ff4040' : '#5a1a1a'; ctx.fillRect(lx, Y - 7, 3, 2);
    ctx.fillStyle = on ? '#2a3a8a' : '#4a7aff'; ctx.fillRect(lx + 3, Y - 7, 3, 2);
    ctx.fillStyle = on ? 'rgba(255,60,60,.18)' : 'rgba(70,120,255,.18)'; ctx.beginPath(); ctx.arc(lx + 3, Y - 6, 9, 0, 7); ctx.fill();
  }
}
// 第 163 項：角色站在高家具（鐵網、貨架、拒馬…）的後面（腳比家具的底部還北邊）、圖有重疊時，把家具再蓋上去
// fl：null＝一樓（地圖上的家具）；某一層＝那一層（二樓、地下室）的家具，只看同一層的角色（第 166 項）
function drawFurnOver(ents, fl = null) {
  const list = fl ? floorOver(fl) : M.overFurn || [];
  for (const o of list) {
    if (o.X > cam.x + VW || o.X + TILE < cam.x || o.Y - 12 > cam.y + VH || o.Y + TILE < cam.y) continue;
    if (ents.some(e => (e.fl || null) === fl && e.x > o.X - 8 && e.x < o.X + TILE + 8 && e.y < o.Y + 12 && e.y > o.Y - 22)) ctx.drawImage(o.cv, o.X - 1, o.Y - 12);
  }
}
// 第 189 項（保險）：角色站在高物件後面時，物件會「再蓋一次」在角色前面；如果物件的南邊（前面）剛好有箱子，箱子的頭會被蓋到
// → 角色附近、北邊一格是擋路物件、而且在角色前面（比角色南邊）的箱子，再畫一次在上面
function drawBoxesFront(ents, list, near) {
  for (const c of list || []) {
    const v = list === M.containers ? M.t[(c.ty - 1) * M.w + c.tx] : tileT(c.tx, c.ty - 1);   // 一樓的箱子看一樓的格子
    if (!(v === T_FURN || v === T_CAR || v === T_BIG)) continue;
    if (ents.some(e => Math.abs(e.x - c.x) < 28 && c.y > e.y && c.y - e.y < 40)) drawContainer(c, c === near);
  }
}
// ---- 大停車場（第 123 項）----
// 柏油比馬路新（顏色深、乾淨），有油漬、輪胎痕；停車格只畫兩側和尾端（開口朝車道），有些線褪色斷掉，尾端前面一條輪擋；
// 車道上的白色箭頭（左邊往上、右邊往下）；一格藍色的身障車位；地上零星的交通錐、購物車（裝飾，不擋路）
function drawParkingLot(g, M, lot) {
  const P = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const X0 = (lot.lx + 1) * TILE, Y0 = (lot.ly + 1) * TILE, W = 10 * TILE, H = 8 * TILE;
  P(X0, Y0, W, H, '#2b2b2e');
  for (let k = 0; k < 220; k++) P(X0 + rnd(W), Y0 + rnd(H), 1, 1, Math.random() < .5 ? '#323236' : '#262628');
  for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(10,10,14,.35)'; g.beginPath(); g.ellipse(X0 + rnd(W), Y0 + rnd(H), 3 + rnd(4), 2 + rnd(2), 0, 0, 7); g.fill(); }   // 油漬
  g.strokeStyle = 'rgba(15,15,18,.4)'; g.lineWidth = 1;
  for (let k = 0; k < 3; k++) { const ax = X0 + 3 * TILE + rnd(6 * TILE); g.beginPath(); g.moveTo(ax, Y0 + rnd(H)); g.quadraticCurveTo(ax + rr(-20, 20), Y0 + rnd(H), ax + rr(-30, 30), Y0 + rnd(H)); g.stroke(); }   // 輪胎痕
  const line = (x, y, w, h) => {                                         // 白線：有時褪色、斷掉
    const n = Math.max(w, h);
    for (let k = 0; k < n; k++) { if (Math.random() < .08) continue; g.fillStyle = Math.random() < .25 ? 'rgba(216,216,208,.45)' : '#d4d4cc'; g.fillRect(w > h ? x + k : x, w > h ? y : y + k, w > h ? 1 : w, w > h ? h : 1); }
  };
  for (const [sx, sy, d] of lot.stalls) {                                // 停車格（2×1）：上下兩條邊＋尾端
    const X = sx * TILE, Y = sy * TILE, tail = d > 0 ? X : X + 2 * TILE - 1;
    if (sx === lot.handicap[0] && sy === lot.handicap[1]) {               // 身障車位：藍底＋白色輪椅
      P(X + 2, Y + 2, 2 * TILE - 4, TILE - 3, '#2a4a8a');
      const cx = X + TILE, cy = Y + 8;
      P(cx - 1, cy - 5, 2, 2, '#f0f0f0'); P(cx - 1, cy - 2, 2, 4, '#f0f0f0'); P(cx - 1, cy + 1, 5, 1, '#f0f0f0'); P(cx + 3, cy + 1, 1, 3, '#f0f0f0');
      g.strokeStyle = '#f0f0f0'; g.beginPath(); g.arc(cx - 1, cy + 3, 3, 0, 7); g.stroke();
    }
    line(X, Y, 2 * TILE, 1); line(X, Y + TILE - 1, 2 * TILE, 1); line(tail, Y, 1, TILE);
    P(d > 0 ? X + 3 : X + 2 * TILE - 5, Y + 3, 2, TILE - 6, '#8a8a86'); P(d > 0 ? X + 3 : X + 2 * TILE - 5, Y + 3, 2, 1, '#b0b0aa');   // 輪擋
  }
  const arrow = (cx, cy, up) => {                                        // 車道上的箭頭
    const s = up ? -1 : 1;
    P(cx - 1, cy - 6, 2, 12, '#d4d4cc');
    for (let k = 0; k < 4; k++) P(cx - k - 1, cy + s * (6 - k) - (up ? 0 : 1), 2 * k + 2, 1, '#d4d4cc');
  };
  for (const ry of [lot.ly + 3, lot.ly + 6]) { arrow((lot.lx + 4) * TILE, ry * TILE + 8, true); arrow((lot.lx + 10) * TILE, ry * TILE + 8, false); }
  // 交通錐、購物車：放在車道上或空的停車格（裝飾，不擋路），跟著地面裝飾一起畫
  // 第 202 項：記下是哪個停車場的（地圖畫完後，被拒馬、車子等物件擋到的會在同一個停車場裡換位置，見 renderMapCanvas 最後）
  if (M.deco) for (let k = ri(2, 4); k > 0; k--) {
    const [ax, ay] = parkDecoSpot(lot);
    M.deco[ay >> 4].push({ x: ax, y: ay, k: Math.random() < .6 ? 'cone' : 'cart', c: 0, ph: Math.random() * 6.28, lot });
  }
}
// 停車場裡隨機一個放交通錐／購物車的位置（車道附近）
function parkDecoSpot(lot) {
  return [(lot.lx + (Math.random() < .5 ? 3 : 9)) * TILE + 4 + rnd(22), (lot.ly + 1) * TILE + 6 + rnd(8 * TILE - 10)];
}
// ---- 第 182 項第二批：新路網的圓角 ----
// 每一格馬路的四個角：
//   凸出去的角（上下左右旁邊和斜角都不是路）→ 修成圓角（半徑 7 像素），圓角外面畫成旁邊的地面
//   凹進來的角（旁邊的空地格子，三面接著路）→ 空地那一格的角補成柏油（圓弧）
// 轉彎、路口、45 度斜路的鋸齒都會變得比較圓滑。只是外觀，走路、碰撞不變
function roundRoadTiles(g, M, GROUND) {
  const W = M.w, H = M.h, r = 7;
  const road = (x, y) => x >= 0 && y >= 0 && x < W && y < H && M.zone[y * W + x] === 0 && M.t[y * W + x] !== T_WALL;
  const soft = (x, y) => { const i = y * W + x, v = M.t[i]; return (v === T_G || v === T_TREE || v === T_BUSH || v === T_CAR) && M.fst[i] === 255; };
  const quad = (X, Y, dx, dy, fill, outside) => {               // 這一格靠 (dx,dy) 那個角的 8×8，圓心往格子裡縮 r
    const cx = dx < 0 ? X + r : X + TILE - r, cy = dy < 0 ? Y + r : Y + TILE - r;
    for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
      const wx = X + px, wy = Y + py;
      if ((dx < 0 ? wx >= cx : wx < cx) || (dy < 0 ? wy >= cy : wy < cy)) continue;   // 只看角落那一塊
      const d = Math.hypot(wx + .5 - cx, wy + .5 - cy);
      if (outside ? d > r : d > r) { g.fillStyle = fill(); g.fillRect(wx, wy, 1, 1); }
    }
  };
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const X = x * TILE, Y = y * TILE;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (road(x, y)) {
        if (road(x + dx, y) || road(x, y + dy) || road(x + dx, y + dy)) continue;
        if (!soft(x + dx, y) || !soft(x, y + dy)) continue;              // 旁邊是建築：不修
        const pal = GROUND[M.zone[y * W + x + dx]] || GROUND[2];
        quad(X, Y, dx, dy, () => Math.random() < .12 ? pal[1] : pal[0], true);
      } else if (soft(x, y) && road(x + dx, y) && road(x, y + dy) && road(x + dx, y + dy)) {
        quad(X, Y, dx, dy, () => Math.random() < .1 ? GROUND[0][1] : GROUND[0][0], true);   // 凹角補成柏油
      }
    }
  }
}
// ---- 第 182 項第二批：新路網的黃線、斑馬線 ----
// 黃色中線：只畫在主幹道（3 格寬）中間，順著路的方向（直的、橫的、45 度斜的），虛線；路口前後 3 格不畫、轉彎的地方不畫
// 斑馬線：主幹道上有別條路接進來的路口，路口前後 3 格各畫一道（只畫在直的那一段上），橫跨整條路
function organicRoadMarks(g, M) {
  const W = M.w, road = (x, y) => x >= 0 && y >= 0 && x < W && y < M.h && M.zone[y * W + x] === 0 && M.t[y * W + x] !== T_WALL;
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // 第 235 項：兩條路並排合成的大馬路——中間（原本的分隔島）畫兩道實線的雙黃線（不能跨越）
  const med = new Map(); for (const [x, y, m] of M.medians || []) med.set(y * W + x, m);
  for (const [x, y, m] of M.medians || []) {
    const X = x * TILE, Y = y * TILE;
    // 雙黃線兩端各縮 3 格（停在斑馬線前後，不伸進路口）：這一格往前、往後都還要有 3 格以上的中線才畫
    const [ax, ay] = m === 1 ? [0, 1] : [1, 0];
    const runOK = s => { for (let k = 1; k <= 3; k++) if (med.get((y + ay * k * s) * W + x + ax * k * s) !== m) return false; return true; };
    if (!runOK(1) || !runOK(-1)) continue;
    if (m === 1) {                                              // 直的分隔島（路在左右兩邊）：同一排連著的分隔島格子一起算中線
      if (med.get(y * W + x - 1) === 1) continue;
      let x1 = x; while (med.get(y * W + x1 + 1) === 1) x1++;
      const cx = (X + (x1 + 1) * TILE) / 2; R_(cx - 4, Y, 2, TILE, '#c9a040'); R_(cx + 2, Y, 2, TILE, '#c9a040');
      // 那一邊是 2 格寬的支線（沒有自己的中線）→ 兩格中間畫白色虛線車道線（3 格寬的主幹道，原本的黃線已經改成白色）
      if (y % 3 !== 2) for (const [r0, s] of [[x - 1, -1], [x1 + 1, 1]]) if (road(r0, y) && road(r0 + s, y) && !road(r0 + 2 * s, y)) R_((s < 0 ? r0 : r0 + 1) * TILE - 1, Y + 2, 2, 12, '#b8b8b0');
    } else {
      if (med.get((y - 1) * W + x) === 2) continue;
      let y1 = y; while (med.get((y1 + 1) * W + x) === 2) y1++;
      const cy = (Y + (y1 + 1) * TILE) / 2; R_(X, cy - 4, TILE, 2, '#c9a040'); R_(X, cy + 2, TILE, 2, '#c9a040');
      if (x % 3 !== 2) for (const [r0, s] of [[y - 1, -1], [y1 + 1, 1]]) if (road(x, r0) && road(x, r0 + s) && !road(x, r0 + 2 * s)) R_(X + 2, (s < 0 ? r0 : r0 + 1) * TILE - 1, 12, 2, '#b8b8b0');
    }
  }
  const nearMed = (x, y, px, py) => { for (let k = 1; k <= 3; k++) if (med.has((y + py * k) * W + x + px * k)) return true; return false; };   // 往這一邊 3 格內是大馬路的中線
  for (const L of M.roadLines || []) {
    if (L.w !== 3 || L.pts.length < 4) continue;
    const T = L.pts.map(([px, py]) => [Math.floor(px / TILE), Math.floor(py / TILE)]);
    const dirAt = i => { const a = T[Math.max(0, i - 1)], b = T[Math.min(T.length - 1, i + 1)]; return [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]; };
    const junc = T.map(([x, y], i) => {                         // 這一點的兩旁（路邊再往外 1～2 格）有路接進來 → 路口
      const [dx, dy] = dirAt(i), px = -dy, py = dx;
      // 第 235 項：那一邊是合成大馬路的另一半（中間是雙黃線）→ 不算路口
      return [2, 3].some(k => (road(x + px * k, y + py * k) && !nearMed(x, y, px, py)) || (road(x - px * k, y - py * k) && !nearMed(x, y, -px, -py)));
    });
    const lane = T.map(([x, y], i) => { const [dx, dy] = dirAt(i); return nearMed(x, y, -dy, dx) || nearMed(x, y, dy, -dx); });   // 第 235 項：這一段是大馬路的一半 → 中線改成白色車道線
    const nearJ = i => { for (let k = -3; k <= 3; k++) if (junc[i + k]) return true; return false; };
    const bend = i => { const a = dirAt(i - 1), b = dirAt(i + 1); return a[0] !== b[0] || a[1] !== b[1]; };
    for (let i = 2; i < T.length - 2; i++) {
      if (nearJ(i) || bend(i) || i % 3 === 2) continue;
      if (M.uturns && M.uturns.length && Math.min(T[i][0], T[i][1], W - 1 - T[i][0], M.h - 1 - T[i][1]) < 11) continue;   // 第 184 項：檢查站前面黃線停掉
      const [x, y] = T[i], [dx, dy] = dirAt(i), X = x * TILE, Y = y * TILE, lc = lane[i] ? '#b8b8b0' : '#c9a040';   // 第 235 項：白色車道線／黃色中線
      if (!road(x, y)) continue;
      if (dy === 0) R_(X + 2, Y + 7, 12, 2, lc);
      else if (dx === 0) R_(X + 7, Y + 2, 2, 12, lc);
      else for (let k = 0; k < 6; k++) R_(X + 4 + k * 1.6 * (dx > 0 ? 1 : -1) + (dx > 0 ? 0 : 8), Y + 4 + k * 1.6 * (dy > 0 ? 1 : -1) + (dy > 0 ? 0 : 8), 2, 2, lc);   // 斜的
    }
    // 斑馬線：每一段連續的路口，前後各退 3 格畫一道
    for (let i = 1; i < T.length - 1; i++) {
      if (!junc[i] || junc[i - 1]) continue;
      let e = i; while (e + 1 < T.length && junc[e + 1]) e++;
      for (const j of [i - 3, e + 3]) {
        if (j < 1 || j >= T.length - 1 || bend(j) || junc[j]) continue;
        const [x, y] = T[j], [dx, dy] = dirAt(j);
        if (dx && dy) continue;                                // 斜的那一段不畫
        const ks = [-1, 0, 1];                                 // 第 235 項：大馬路的斑馬線一路畫過整條路（往兩邊多畫，直到不是路為止，最多 4 格）
        for (const s of [-1, 1]) for (let k = 2; k <= 5; k++) { const tx = dy ? x + k * s : x, ty = dx ? y + k * s : y; if (!road(tx, ty) || !nearMed(x, y, dy ? s : 0, dx ? s : 0)) break; ks.push(k * s); }
        for (const k of ks) {
          const tx = dy ? x + k : x, ty = dx ? y + k : y, X = tx * TILE, Y = ty * TILE;
          if (!road(tx, ty)) continue;
          if (dx) for (let s = 1; s < 16; s += 5) R_(X + 2, Y + s, 12, 3, '#c8c8c0');   // 橫的路：橫條紋一排排疊下去
          else for (let s = 1; s < 16; s += 5) R_(X + s, Y + 2, 3, 12, '#c8c8c0');
        }
      }
    }
  }
}
// ---- 第 179 項：直角轉彎的圓弧 ----
// 只有兩條路接在一起（一條直的、一條橫的）的路口：
//   外側＝兩條路都沒接過去的那個角：路口方塊裡「離內角超過 3 格」的部分改成旁邊的地面，沿著圓弧畫一條路緣
//   內側＝兩條路相夾的那個角：那一格人行道的轉角修成小圓角（露出一點柏油）
//   黃色中線：沿著轉彎畫一段虛線圓弧
// 只是外觀，走路、碰撞不變
function roundCorners(g, M, GROUND) {
  const W = M.w, road = (x, y) => x >= 0 && y >= 0 && x < W && y < M.h && M.zone[y * W + x] === 0;
  const COLS = Math.round((W - 4) / ROAD_PX), ROWS = Math.floor((M.h - 4) / ROAD_PY);
  for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS - 1; gx++) {
    const jx = 2 + gx * ROAD_PX + 12, jy = 2 + gy * ROAD_PY + 10;
    if (!road(jx + 1, jy + 1)) continue;
    const N = road(jx + 1, jy - 1), S = road(jx + 1, jy + 3), Wd = road(jx - 1, jy + 1), E = road(jx + 3, jy + 1);
    if (N + S + Wd + E !== 2 || N === S) continue;                      // 只要「一直一橫」的 L 形
    const X = jx * TILE, Y = jy * TILE, S3 = RW * TILE;
    const cx = E ? X + S3 : X, cy = N ? Y : Y + S3;                     // 內角（兩條路相夾的那個角）
    // 外側：用對角那一格的地面顏色，把圓弧外面蓋掉
    const ox = E ? jx - 1 : jx + RW, oy = N ? jy + RW : jy - 1, oz = M.zone[oy * W + ox], pal = GROUND[oz] || GROUND[2];
    for (let py = 0; py < S3; py++) for (let px = 0; px < S3; px++) {
      const wx = X + px, wy = Y + py, d = Math.hypot(wx + .5 - cx, wy + .5 - cy);
      if (d > S3) { g.fillStyle = Math.random() < .12 ? (Math.random() < .5 ? pal[1] : pal[2]) : pal[0]; g.fillRect(wx, wy, 1, 1); }
      else if (d > S3 - 2) { g.fillStyle = d > S3 - 1 ? '#6e6d68' : '#4a4945'; g.fillRect(wx, wy, 1, 1); }   // 路緣
    }
    // 內側：對角那一格人行道的轉角修圓（半徑 7 像素）
    const ix = E ? jx + RW : jx - 1, iy = N ? jy - 1 : jy + RW;
    if (M.zone[iy * W + ix] === 1) {
      const tx = ix * TILE, ty = iy * TILE, ccx = E ? tx + 7 : tx + TILE - 7, ccy = N ? ty + TILE - 7 : ty + 7;   // 圓角的圓心（在人行道格子裡、靠路口的那個角）
      for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
        const wx = tx + px, wy = ty + py, inCorner = (E ? wx < ccx : wx >= ccx) && (N ? wy >= ccy : wy < ccy);
        if (!inCorner) continue;
        const d = Math.hypot(wx + .5 - ccx, wy + .5 - ccy);
        if (d > 7) { g.fillStyle = GROUND[0][0]; g.fillRect(wx, wy, 1, 1); } else if (d > 6) { g.fillStyle = '#4a4945'; g.fillRect(wx, wy, 1, 1); }
      }
    }
    // 黃色中線：半徑 1.5 格的虛線圓弧（從一條路的中線接到另一條路的中線）
    const a0 = Math.atan2((N ? Y : Y + S3) - cy, X + S3 / 2 - cx), a1 = Math.atan2(Y + S3 / 2 - cy, (E ? X + S3 : X) - cx);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 24; k++) {
      if (k % 6 >= 4) continue;                                        // 虛線
      const a = a0 + da * k / 24, r = S3 / 2;
      g.fillStyle = '#c9a040'; g.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 2, 2);
    }
  }
}
// ---- 第 170 項：輪胎痕（只是畫在地上，不擋任何東西）----
// 一組輪胎痕＝兩條平行的細線（輪距 10 像素），半透明、斷斷續續；柏油、水泥上偏黑，空地、草地上偏咖啡色（泥土被壓過）
function tireTracks(g, M) {
  const W = M.w, ZAT = (px, py) => M.zone[(py >> 4) * W + (px >> 4)];
  const ASPH = new Set([0, 1, 5, 6]);
  // 沿著一串點（每 1 像素一個）畫兩條輪胎痕；heavy＝煞車痕（比較粗、比較深）
  const drawPath = (pts, heavy = false) => {
    let gap = 0; const a = heavy ? .34 : .16 + Math.random() * .12;
    for (let i = 1; i < pts.length - 1; i++) {
      if (gap > 0) { gap--; continue; }
      if (!heavy && Math.random() < .04) { gap = 2 + rnd(6); continue; }       // 斷斷續續
      const [x, y] = pts[i], dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L * 5, ny = dx / L * 5;                                 // 往兩邊各 5 像素（輪距 10）
      for (const s of [-1, 1]) {
        const px = Math.round(x + nx * s), py = Math.round(y + ny * s);
        if (px < 0 || py < 0 || px >= W * TILE || py >= M.h * TILE) continue;
        g.fillStyle = ASPH.has(ZAT(px, py)) ? `rgba(10,10,12,${a})` : `rgba(58,42,26,${a + .06})`;
        g.fillRect(px, py, heavy ? 2 : 1 + (Math.random() < .5 ? 1 : 0), heavy ? 2 : 1 + (Math.random() < .5 ? 1 : 0));
      }
    }
  };
  const line = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0))), out = []; for (let k = 0; k <= n; k++) out.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); return out; };
  const bez = (x0, y0, cx, cy, x1, y1) => { const out = []; for (let k = 0; k <= 60; k++) { const t = k / 60, u = 1 - t; out.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]); } return out; };
  const COLS = Math.round((W - 4) / ROAD_PX), ROWS = Math.floor((M.h - 4) / ROAD_PY);
  const LXp = gx => (2 + gx * ROAD_PX) * TILE, LYp = gy => (2 + gy * ROAD_PY) * TILE;
  const road = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < M.h && M.zone[ty * W + tx] === 0;
  // ① 馬路：約 25% 的路段有一段直的輪胎痕（沿著某一個車道），約 8% 有一道急煞車的痕跡（第 182 項：新路網第二批再做）
  if (!M.organic) for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) {
    if (gx < COLS - 1) {                                                         // 直的路（在街區 gx 右邊）
      const tx = 2 + gx * ROAD_PX + 12, ty = 2 + gy * ROAD_PY + 5;
      if (road(tx, ty) && road(tx + 2, ty)) {
        const lane = (tx * TILE) + (Math.random() < .5 ? 13 : 35), y0 = LYp(gy) + rnd(3) * TILE, len = (3 + rnd(6)) * TILE;
        if (Math.random() < .25) drawPath(line(lane + rr(-2, 2), y0, lane + rr(-3, 3), Math.min(y0 + len, LYp(gy) + 10 * TILE)));
        if (Math.random() < .08) { const sy = y0 + rnd(4 * TILE); drawPath(line(lane, sy, lane + rr(-2, 2), sy + 16 + rnd(14)), true); }
      }
    }
    if (gy < ROWS - 1) {                                                         // 橫的路（在街區 gy 下面）
      const tx = 2 + gx * ROAD_PX + 5, ty = 2 + gy * ROAD_PY + 10;
      if (road(tx, ty) && road(tx, ty + 2)) {
        const lane = (ty * TILE) + (Math.random() < .5 ? 13 : 35), x0 = LXp(gx) + rnd(3) * TILE, len = (3 + rnd(6)) * TILE;
        if (Math.random() < .25) drawPath(line(x0, lane + rr(-2, 2), Math.min(x0 + len, LXp(gx) + 12 * TILE), lane + rr(-3, 3)));
        if (Math.random() < .08) { const sx = x0 + rnd(4 * TILE); drawPath(line(sx, lane, sx + 16 + rnd(14), lane + rr(-2, 2)), true); }
      }
    }
  }
  // ② 路口轉彎：從一條路轉進另一條路（四分之一的彎）；只有兩條路的直角轉角比較常有
  if (!M.organic) for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS - 1; gx++) {
    const jx = 2 + gx * ROAD_PX + 12, jy = 2 + gy * ROAD_PY + 10;              // 路口（3×3）左上角
    if (!road(jx + 1, jy + 1)) continue;
    const dirs = []; if (road(jx + 1, jy - 1)) dirs.push('N'); if (road(jx + 1, jy + 3)) dirs.push('S'); if (road(jx - 1, jy + 1)) dirs.push('W'); if (road(jx + 3, jy + 1)) dirs.push('E');
    const pairs = []; for (const a of dirs) for (const b of dirs) if (a < b && ('NS'.includes(a) !== 'NS'.includes(b))) pairs.push([a, b]);
    if (!pairs.length || Math.random() > (dirs.length === 2 ? .6 : .3)) continue;
    const X = jx * TILE, Y = jy * TILE, mid = { N: [X + 24, Y], S: [X + 24, Y + 48], W: [X, Y + 24], E: [X + 48, Y + 24] };
    const out = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
    const [a, b] = pairs[rnd(pairs.length)], ext = (d, k) => [mid[d][0] + out[d][0] * k, mid[d][1] + out[d][1] * k];
    const la = (1 + rnd(3)) * TILE, lb = (1 + rnd(3)) * TILE;
    drawPath([...line(...ext(a, la), ...mid[a]), ...bez(...mid[a], X + 24, Y + 24, ...mid[b]), ...line(...mid[b], ...ext(b, lb))]);
  }
  // ①' 第 182 項第二批：新路網——沿著每條路的中心線挑一段畫輪胎痕（順著路轉彎、斜走），偶爾一道煞車痕
  if (M.organic) for (const L of M.roadLines || []) {
    // 把中心線變成每 1 像素一個點，並且往某一個車道偏一點
    const dense = (pts, off) => {
      const out = [];
      for (let k = 1; k < pts.length; k++) {
        const [ax, ay] = pts[k - 1], [bx, by] = pts[k], len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len * off, ny = (bx - ax) / len * off;
        out.push(...line(ax + nx, ay + ny, bx + nx, by + ny));
      }
      return out;
    };
    const n = L.pts.length;
    if (n >= 2 && Math.random() < (L.w === 3 ? .4 : .25)) {
      const span = Math.min(n - 1, L.w === 3 ? ri(6, 14) : ri(2, 8)), s = rnd(Math.max(1, n - span));
      const sub = L.pts.slice(s, s + span + 1); if (sub.length >= 2) drawPath(dense(sub, (Math.random() < .5 ? -1 : 1) * (L.w === 3 ? rr(8, 13) : rr(3, 7))));
    }
    if (L.w === 3 && n > 6 && Math.random() < .12) { const s = rnd(n - 3); drawPath(dense(L.pts.slice(s, s + 2), rr(-10, 10)), true); }
  }
  // ③' 第 184 項：檢查站前面的迴轉輪胎痕（開到檢查站前面，畫一個 U 字掉頭）
  for (const u of M.uturns || []) for (let k = ri(1, 2); k > 0; k--) {
    const r = Math.max(10, u.r + rr(-3, 3)), ax = -u.iy, ay = u.ix, back = rr(30, 60), pts = [];
    // 從裡面開過來（車道 A）→ 半圓 → 開回去（車道 B）；半圓的頂點朝著檢查站
    for (let s = back; s > 0; s--) pts.push([u.x + ax * r + u.ix * s, u.y + ay * r + u.iy * s]);
    for (let t = 0; t <= 40; t++) { const th = Math.PI * t / 40, c = Math.cos(th), sn = Math.sin(th); pts.push([u.x + ax * r * c - u.ix * r * .6 * sn, u.y + ay * r * c - u.iy * r * .6 * sn]); }
    for (let s = 1; s < back; s++) pts.push([u.x - ax * r + u.ix * s, u.y - ay * r + u.iy * s]);
    drawPath(pts);
  }
  // ③ 封鎖線的缺口：1～2 組輪胎痕直直穿過缺口，前後各延伸 3～5 格（有人開車經過這裡）
  for (const gp of M.gapTracks || []) for (let k = ri(1, 2); k > 0; k--) {
    const a = (gp.a0 + .5 + Math.random() * (gp.n - 1)) * TILE, c0 = (gp.c0 - 3 - rnd(3)) * TILE, c1 = (gp.c0 + RW + 3 + rnd(3)) * TILE;
    drawPath(gp.V ? line(c0, a + rr(-3, 3), c1, a + rr(-3, 3)) : line(a + rr(-3, 3), c0, a + rr(-3, 3), c1));
  }
  // ⑤ 菜園：泥土小路上的車轍（從籬笆的缺口開到最近的馬路，第 175 項）
  for (const [ax, ay, bx, by] of M.fieldPaths || []) drawPath(line(ax, ay, bx, by));
  // ④ 倉庫大門：從外面的路開進大門，再一路彎到南邊的鐵捲門前面
  for (const yd of M.yards || []) {
    const gc = (yd.ga + 2.5) * TILE, rollY = (yd.rollY + 1.5) * TILE;
    if (yd.gSide === 's') drawPath(line(gc + rr(-4, 4), (yd.y1 + 3) * TILE, gc + rr(-6, 6), rollY));
    else {
      const sgn = yd.gSide === 'w' ? 1 : -1, xOut = (yd.gSide === 'w' ? yd.x0 - 3 : yd.x1 + 3) * TILE;
      const xTurn = (yd.gSide === 'w' ? yd.bx - 2.5 : yd.bx + yd.bw + 1.5) * TILE, dy = Math.sign(rollY - gc) || 1;
      drawPath([...line(xOut, gc, xTurn - sgn * 24, gc), ...bez(xTurn - sgn * 24, gc, xTurn, gc, xTurn, gc + dy * 24), ...line(xTurn, gc + dy * 24, xTurn, rollY)]);
    }
  }
}
// ---- 第 160 項：倉庫的水泥地破損 ----
// 貨場（室外）：每 4 格一條水泥板接縫、彎彎曲曲的大裂痕（縫裡長小草）、深色補丁、油漬、褪色的白線；越靠近鐵網越破、邊緣有雜草長進來
// 倉庫裡（室內地板）：比較細的龜裂、斑駁的舊油漬；大門前的車道：輪胎痕
function concreteWear(g, M) {
  const P = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, W = M.w;
  const crack = (x, y, len, col, w = 1) => {                  // 隨機漫步的裂痕（偶爾分岔）
    let a = Math.random() * 6.283;
    for (let k = 0; k < len; k++) {
      a += (Math.random() - .5) * .9; x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4; P(Math.round(x), Math.round(y), w, w, col);
      if (Math.random() < .04) crack(x, y, len * .4 | 0, col, 1);
    }
  };
  for (const yd of M.yards || []) {
    for (let y = yd.y0; y <= yd.y1; y++) for (let x = yd.x0; x <= yd.x1; x++) {
      const i = y * W + x, X = x * TILE, Y = y * TILE;
      const outdoor = M.fst[i] === 255 && M.zone[i] === 6, indoor = M.fst[i] === 3;
      if (!outdoor && !indoor) continue;
      if (outdoor) {
        const edge = Math.min(x - yd.x0, yd.x1 - x, y - yd.y0, yd.y1 - y);   // 離外圍多近（越近越破）
        if ((x - yd.x0) % 4 === 0) P(X, Y, 1, TILE, 'rgba(30,30,28,.35)');   // 水泥板接縫
        if ((y - yd.y0) % 4 === 0) P(X, Y, TILE, 1, 'rgba(30,30,28,.35)');
        if (Math.random() < (edge <= 2 ? .3 : .12)) { crack(X + rnd(16), Y + rnd(16), 10 + rnd(18), 'rgba(28,28,26,.75)'); if (Math.random() < .5) P(X + rnd(14), Y + rnd(14), 1, 2, '#4a6a34'); }   // 裂痕＋縫裡的小草
        if (Math.random() < .05) { const w2 = 5 + rnd(8), h2 = 4 + rnd(6); P(X + rnd(16 - w2 / 2), Y + rnd(16 - h2 / 2), w2, h2, 'rgba(40,40,42,.45)'); }   // 補丁
        if (Math.random() < .05) { g.fillStyle = 'rgba(15,15,18,.32)'; g.beginPath(); g.ellipse(X + 8, Y + 8, 3 + rnd(5), 2 + rnd(3), 0, 0, 7); g.fill(); }   // 油漬
        if (Math.random() < .25) for (let k = 0; k < 4; k++) P(X + rnd(16), Y + rnd(16), 2 + rnd(3), 1 + rnd(2), Math.random() < .5 ? 'rgba(90,90,84,.5)' : 'rgba(70,70,66,.5)');   // 斑駁
        if (edge <= 1 && Math.random() < .6) for (let k = 0; k < 3; k++) { const gx = X + rnd(15), gy = Y + rnd(14); P(gx, gy, 1, 2, '#4e6e36'); P(gx + 1, gy + 1, 1, 1, '#3e5a2a'); }   // 邊緣長進來的雜草
      } else {
        if (Math.random() < .1) crack(X + rnd(16), Y + rnd(16), 6 + rnd(10), 'rgba(30,30,30,.5)');
        if (Math.random() < .08) { g.fillStyle = 'rgba(20,20,24,.22)'; g.beginPath(); g.ellipse(X + rnd(16), Y + rnd(16), 4 + rnd(6), 2 + rnd(4), 0, 0, 7); g.fill(); }   // 斑駁的舊油漬
        if (Math.random() < .2) for (let k = 0; k < 3; k++) P(X + rnd(16), Y + rnd(16), 2 + rnd(3), 1, 'rgba(110,110,104,.35)');
      }
    }
    // 大門前的車道：路緣在兩邊斷開（第 171 項：大門可能在南、西、東）
    if (yd.gSide === 's') { const yy = yd.y1 * TILE; P((yd.ga - 1) * TILE, yy, 2, TILE, '#7a7a74'); P((yd.ga + 6) * TILE - 2, yy, 2, TILE, '#7a7a74'); }
    else { const xx = (yd.gSide === 'w' ? yd.x0 : yd.x1) * TILE; P(xx, (yd.ga - 1) * TILE, TILE, 2, '#7a7a74'); P(xx, (yd.ga + 6) * TILE - 2, TILE, 2, '#7a7a74'); }
  }
}
// ---- 路面的破損（第 114 項）：畫在馬路標線之後（標線也會跟著裂、褪色），家具、車子之前 ----
// 柏油路：彎彎曲曲的裂痕、坑洞（偶爾積水）、補丁、褪色；人行道：石板裂痕、缺角、整塊不見變成草皮／泥土、縫裡長小草
// 越靠近草地、公園，人行道越破（像草慢慢長進來）
function roadWear(g, M, GROUND) {
  const W = M.w, H = M.h, P = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const zoneAt = (px, py) => { const x = px >> 4, y = py >> 4; if (x < 0 || y < 0 || x >= W || y >= H) return -1; const i = y * W + x; return (M.t[i] === T_G || M.t[i] === T_CAR) && M.fst[i] === 255 ? M.zone[i] : -1; };
  const natNear = (x, y) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = (y + b) * W + x + a; if (NATURAL_ZONE.has(M.zone[j]) && M.fst[j] === 255) return M.zone[j]; } return 0; };
  // 隨機漫步畫一條裂痕（只畫在同一種路面上），偶爾分岔
  const crack = (x, y, len, z, col, depth = 0) => {
    let a = Math.random() * 6.28;
    for (let k = 0; k < len; k++) {
      a += (Math.random() - .5) * .9; x += Math.cos(a); y += Math.sin(a);
      if (zoneAt(x | 0, y | 0) !== z) return;
      P(x | 0, y | 0, 1, 1, col);
      if (depth < 1 && Math.random() < .04) crack(x, y, len * .4 | 0, z, col, depth + 1);
    }
  };
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (M.t[i] !== T_G && M.t[i] !== T_CAR) continue;
    const z = M.zone[i], X = x * TILE, Y = y * TILE, R = Math.random;
    if (z === 0) {                                            // 柏油路
      if (R() < .3) for (let k = ri(2, 5); k > 0; k--) P(X + rnd(14), Y + rnd(14), ri(2, 4), ri(1, 3), GROUND[0][0]);   // 褪色（標線斷斷續續）
      if (R() < .02) { P(X + rnd(6), Y + rnd(8), ri(8, 13), ri(6, 9), '#29292b'); }                                       // 補丁
      if (R() < .12) crack(X + rnd(16), Y + rnd(16), ri(8, 30), 0, 'rgba(10,10,12,.55)');                                 // 裂痕
      if (R() < .015) {                                                                                                   // 坑洞
        const cx = X + 4 + rnd(8), cy = Y + 4 + rnd(8), r = ri(2, 4);
        for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r + rnd(3)) P(cx + a, cy + b, 1, 1, '#1a1a1c');
        if (R() < .3) P(cx - 1, cy - 1, r, r - 1 || 1, '#2a3a4c');                                                         // 積水
        for (let k = 0; k < 4; k++) P(cx + ri(-r - 2, r + 2), cy + ri(-r - 2, r + 2), 1, 1, '#4a4a4c');                    // 碎石
      }
    } else if (z === 1) {                                     // 人行道石板
      const nz = natNear(x, y), f = nz ? 2.5 : 1;
      const soil = GROUND[nz || 2];                           // 露出來的地面：接旁邊的草地／院子顏色
      if (R() < .04 * f) {                                    // 整塊不見：變成草皮或泥土，邊緣留一點破掉的石板
        const t = R() < .6 ? soil : GROUND[7];
        P(X + 1, Y + 1, 14, 14, t[0]);
        for (let k = 0; k < 10; k++) P(X + 1 + rnd(14), Y + 1 + rnd(14), 1, 1, R() < .5 ? t[1] : t[2]);
        for (let k = 0; k < 6; k++) P(X + rnd(14), Y + rnd(14), ri(2, 4), ri(1, 3), GROUND[1][R() < .5 ? 0 : 2]);   // 碎掉的石板塊
        if (M.deco && R() < .8) M.deco[y].push({ x: X + 4 + rnd(8), y: Y + 6 + rnd(6), k: 'tuft', c: rnd(3), ph: R() * 6.28 });
      } else if (R() < .05 * f) {                             // 缺一角：三角形露出泥土，旁邊長一點草
        const cx = R() < .5 ? 0 : 1, cy = R() < .5 ? 0 : 1, s = ri(4, 7);
        for (let k = 0; k < s; k++) P(X + (cx ? 16 - (s - k) : 0), Y + (cy ? 16 - k - 1 : k), s - k, 1, soil[0]);
        P(X + (cx ? 13 : 2), Y + (cy ? 13 : 2), 1, 1, soil[1]);
      } else if (R() < .08 * f) {                             // 裂痕：一條斜的，或從一點裂開的星狀
        if (R() < .6) crack(X + rnd(16), Y + rnd(16), ri(8, 18), 1, 'rgba(30,28,24,.6)');
        else { const sx = X + 4 + rnd(8), sy = Y + 4 + rnd(8); for (let k = 0; k < 3; k++) crack(sx, sy, ri(4, 8), 1, 'rgba(30,28,24,.6)'); }
      }
      if (M.deco && R() < .06 * f) M.deco[y].push({ x: X + (R() < .5 ? 1 : rnd(16)), y: Y + (R() < .5 ? 1 : rnd(16)) + 2, k: 'weed', c: rnd(3), ph: R() * 6.28 });   // 石板縫裡的小草
    }
  }
}
// 噴水池的水花（第 144 項）：從柱頂的小水盆往四周噴出、落回池子裡，一直在跳動
function drawFountainSpray() {
  const t = performance.now() / 1000;
  for (const f of M.fountains || []) {
    if (f.x < cam.x - 40 || f.x > cam.x + VW + 40 || f.y < cam.y - 40 || f.y > cam.y + VH + 40) continue;
    for (let i = 0; i < 14; i++) {
      const ph = (t * .9 + i / 14) % 1, a = i / 14 * 6.283 + Math.sin(i * 7.3) * .3, r = ph * 11;
      const x = f.x + Math.cos(a) * r, y = f.y - 11 + Math.sin(a) * r * .55 - Math.sin(ph * Math.PI) * 8 + ph * 9;   // 拋物線：先往上再落下
      ctx.fillStyle = ph < .8 ? 'rgba(200,235,255,.85)' : 'rgba(200,235,255,.4)'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    ctx.fillStyle = 'rgba(220,245,255,.7)'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 14 - Math.round(Math.abs(Math.sin(t * 6)) * 2), 2, 3);   // 中間往上噴的水柱
  }
}
// ---- 大樹的樹冠（第 121 項）：3 格寬 × 2 格高，畫在角色上面；不擋走路、視線、子彈 ----
// 每種樹冠先畫成一張小圖（幾個圓疊在一起、一顆一顆的像素、左上亮右下暗、深色外框），之後重複用
const CANOPY_COL = [['#1c3a20', '#2e5a32', '#4a7e44'], ['#203a1a', '#36602a', '#5a8a3a'], ['#1a3424', '#2a5038', '#447a52'], ['#2a3a18', '#4a5e26', '#6e8634']];
const canopyCv = [];
function canopyImg(v) {
  if (canopyCv[v]) return canopyCv[v];
  const W = 54, H = 42, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), [dk, md, lt] = CANOPY_COL[v];
  let seed = v * 977 + 13; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blobs = [[27, 22, 17], [14, 25, 11], [40, 25, 11], [20, 13, 11], [34, 13, 11], [27, 30, 12]];
  const inside = (x, y) => blobs.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) { if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) { g.fillStyle = '#0c180e'; g.fillRect(x, y, 1, 1); } continue; }
    const l = (W - x) / W * .5 + (H - y) / H * .5 + (R() - .5) * .35;   // 左上比較亮
    g.fillStyle = l > .72 ? lt : l > .42 ? md : dk; g.fillRect(x, y, 1, 1);
  }
  for (let k = 0; k < 40; k++) { g.fillStyle = R() < .5 ? 'rgba(255,255,220,.18)' : 'rgba(0,0,0,.18)'; const x = R() * W | 0, y = R() * H | 0; if (inside(x, y)) g.fillRect(x, y, 2, 1); }   // 葉子的小點
  return canopyCv[v] = c;
}
// 每一幀畫看得到的樹冠；主角或看得到的怪物站在樹冠底下時，那棵樹的樹冠變半透明；跟著風輕輕晃
function drawCanopies(seen) {
  if (!M.trees) return;
  const t = performance.now() / 1000, p = player;
  for (const tr of M.trees) {
    const X = tr.x * TILE - 19, Y = tr.y * TILE - 38;
    if (X > cam.x + VW || X + 54 < cam.x || Y > cam.y + VH || Y + 42 < cam.y) continue;
    const under = e => e.x > X + 2 && e.x < X + 52 && e.y > Y && e.y < Y + 50;
    const gust = Math.max(0, Math.sin(t * .9 - tr.x * TILE * .012 - tr.y * TILE * .006));
    ctx.globalAlpha = (!p.fl && under(p)) || seen.some(under) ? .35 : 1;
    ctx.drawImage(canopyImg(tr.v), X + Math.round(gust * gust * 1.4), Y);
  }
  ctx.globalAlpha = 1;
}
// 每一幀畫看得到的地面裝飾；風一陣一陣從左上往右下吹（像波浪），草和花的上半部跟著擺 0～2 像素
const DECO_COL = {
  tuft: [['#3e6a2e', '#5a8a3a'], ['#46743a', '#6a9a44'], ['#36602a', '#4e7e34']],
  flower: ['#f2efe6', '#f0d050', '#c8a0e8'],
  leaf: ['#8a5a24', '#b07a2a', '#6a7a2a'],
};
function drawDeco() {
  if (!M.deco) return;
  const t = performance.now() / 1000, y0 = Math.max(0, Math.floor(cam.y / TILE) - 1), y1 = Math.min(M.h - 1, Math.floor((cam.y + VH) / TILE) + 1);
  const xa = cam.x - 8, xb = cam.x + VW + 8, P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  for (let ty = y0; ty <= y1; ty++) for (const d of M.deco[ty]) {
    if (d.x < xa || d.x > xb) continue;
    const gust = Math.max(0, Math.sin(t * .9 - d.x * .012 - d.y * .006));          // 這裡現在有沒有風（一陣一陣、往右下傳過去）
    const s = Math.round(gust * gust * 1.6 * (.6 + .4 * Math.sin(t * 7 + d.ph)));   // 搖擺的像素
    const x = d.x, y = d.y;
    if (d.k === 'tuft' || d.k === 'dry' || d.k === 'weed') {                          // 草叢：幾根草，上半段跟著風偏
      const [dk, lt] = d.k === 'dry' ? ['#7a6a3a', '#a08a4a'] : DECO_COL.tuft[d.c];
      const blades = d.k === 'weed' ? [[0, 3], [2, 2]] : [[-2, 3], [0, 5], [2, 4], [1, 3]];
      for (const [bx, h] of blades) { P(x + bx, y - Math.ceil(h / 2), 1, Math.ceil(h / 2), dk); P(x + bx + s, y - h, 1, Math.floor(h / 2), lt); }
    } else if (d.k === 'flower') {                                                    // 小花：莖＋花瓣＋花心
      P(x, y - 2, 1, 2, '#3e6a2e'); P(x + s, y - 4, 1, 2, '#4e7e34');
      P(x - 1 + s, y - 6, 3, 2, DECO_COL.flower[d.c]); P(x + s, y - 7, 1, 1, DECO_COL.flower[d.c]); P(x + s, y - 6, 1, 1, '#e8a030');
    } else if (d.k === 'tall') {                                                      // 第 233 項：森林邊緣的高草（比一般草叢高一倍、顏色深一點）
      const [dk, lt] = DECO_COL.tuft[d.c];
      for (const [bx, h] of [[-3, 6], [-1, 9], [1, 7], [3, 8], [0, 5]]) { const lo = Math.ceil(h / 2); P(x + bx, y - lo, 1, lo, '#2a4a22'); P(x + bx + s, y - h, 1, h - lo, bx & 1 ? lt : dk); }
    } else if (d.k === 'sapling') {                                                   // 第 233 項：小樹苗（細細的樹幹＋幾片葉子，頂端跟著風晃）
      P(x - 1, y, 3, 1, 'rgba(0,0,0,.25)');
      P(x, y - 6, 1, 6, '#5a3c22'); P(x + s, y - 10, 1, 4, '#6a4a2a');
      const lf = [['#3e6a2e', -2, -7], ['#4e7e34', 1, -9], ['#36602a', -2, -11], ['#5a8a3a', 0, -12], ['#46743a', 2, -6]];
      for (const [c, lx, ly] of lf) P(x + lx + (ly < -8 ? s : 0), y + ly, 2, 2, c);
    } else if (d.k === 'fern') {                                                      // 蕨類：左右兩排葉子
      for (let k = 0; k < 4; k++) { const sx = Math.round(s * k / 3); P(x + sx, y - k * 2, 1, 2, '#2e5a2a'); P(x - 2 + sx, y - k * 2 - 1, 2, 1, '#4a7a3a'); P(x + 1 + sx, y - k * 2 - 1, 2, 1, '#4a7a3a'); }
    } else if (d.k === 'cone') {                                                      // 交通錐（停車場）
      P(x - 3, y + 1, 7, 2, 'rgba(0,0,0,.3)');
      P(x - 4, y - 1, 9, 3, '#4a4a50'); P(x - 3, y - 7, 7, 7, '#4a4a50'); P(x - 2, y - 9, 5, 3, '#4a4a50');   // 第 168 項：深灰色描邊（可以穿過）
      P(x - 3, y, 7, 1, '#2a2a2a');
      P(x - 2, y - 6, 5, 6, '#e06a20'); P(x - 1, y - 8, 3, 2, '#e06a20'); P(x - 2, y - 4, 5, 1, '#f0f0f0'); P(x - 2, y - 6, 1, 6, '#f08a40');
    } else if (d.k === 'cart') {                                                      // 被丟下的購物車（停車場）
      P(x - 5, y + 1, 11, 2, 'rgba(0,0,0,.3)');
      P(x - 7, y - 8, 13, 9, '#4a4a50');                                              // 第 168 項：深灰色描邊
      P(x - 5, y - 6, 10, 6, '#8a9098'); P(x - 4, y - 5, 8, 4, '#3a3e44');
      for (let k = -3; k <= 3; k += 2) P(x + k, y - 5, 1, 4, '#8a9098');
      P(x - 6, y - 7, 2, 1, '#c03a2a'); P(x - 4, y, 1, 1, '#222'); P(x + 3, y, 1, 1, '#222');
    } else {                                                                          // 落葉：風大的時候被吹動一點
      const o = gust > .85 ? Math.round((gust - .85) * 14) : 0;
      P(x + o, y, 2, 1, DECO_COL.leaf[d.c]); P(x + o + (d.ph > 3 ? 1 : -1), y + 1, 2, 1, DECO_COL.leaf[d.c]);
    }
  }
}
// ---- 第 207 項：牆外的景色（地圖外面不是全黑，看起來世界還有延續）----
// 地圖外面一圈 OUT_B 格：草地（深淺斑塊）、樹叢和灌木（越往外越密）、馬路穿過檢查站之後繼續往外延伸，
// 最後越往外越暗（像被霧和黑夜吞掉）。只是外觀：外圍那圈牆照樣擋著，走不出去
const OUT_B = 7;                                              // 牆外畫幾格
const OUT_VIEW = 2 * TILE;                                    // 鏡頭最多可以往牆外多看幾像素
// 第 208 項：地圖最外面那一圈（擋路用的牆）
const isRing = (M, x, y) => x === 0 || y === 0 || x === M.w - 1 || y === M.h - 1;
// 第 220 項：小鎮形狀外面的密林（格子是牆，畫成灌木叢＋樹冠）
const isForestWall = (M, i) => !!M.land && !M.land[i] && M.t[i] === T_WALL;
// 第 233 項：每一格離森林幾格（森林＝小鎮形狀外面，穿過森林的馬路不算；只算到 4，再遠都是 9；沒有小鎮形狀的地圖全部 9）
function forestDist(M) {
  const W = M.w, H = M.h, d = new Uint8Array(W * H).fill(9), q = [];
  if (!M.land) return d;
  for (let i = 0; i < W * H; i++) if (!M.land[i] && !(M.zone[i] <= 1 && M.t[i] !== T_WALL)) { d[i] = 0; q.push(i); }   // 馬路、人行道（zone 0、1）不算森林
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = i / W | 0; if (d[i] >= 4) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || d[j] !== 9) continue; d[j] = d[i] + 1; q.push(j); }
  }
  return d;
}
// 外圍那一格是不是「馬路的出口」：往地圖裡面一格是檢查站的貨櫃、底下是馬路 → 這格畫成柏油路（不畫灌木），路往外延伸
function edgeExit(M, x, y) {
  if (!isRing(M, x, y) || ((x === 0 || x === M.w - 1) && (y === 0 || y === M.h - 1))) return false;
  const ix = x === 0 ? 1 : x === M.w - 1 ? M.w - 2 : x, iy = y === 0 ? 1 : y === M.h - 1 ? M.h - 2 : y, i = iy * M.w + ix;
  return M.zone[i] === 0 && M.t[i] === T_FURN && M.furn[i] >= FURN.CONTAINER_H && M.furn[i] <= FURN.CONTAINER_V2;
}
// 外圍那一格、小鎮外面的密林畫成茂密的灌木叢（取代原本的水泥牆）；畫在「擋路的那層」（黑色描邊）
// 第 223 項：改得圓滑——看上下左右哪幾邊也是樹叢：接著的那邊整片連過去（看不出一格一格），
//   露在外面的那邊是圓的（中間一個大圓，轉角自然變圓），外緣再長幾團小葉叢，輪廓高低起伏、不是直線
function hedgeTile(g, X, Y, x, y, M, phase = -1) {
  const W = M.w, H = M.h;
  const bushy = (tx, ty) => {                                                 // 這一格也算樹叢嗎（地圖外面、外圍那圈、小鎮外面的密林和大樹）
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
    const i = ty * W + tx, v = M.t[i];
    if (v === T_WALL) return isRing(M, tx, ty) ? !edgeExit(M, tx, ty) : isForestWall(M, i);
    return v === T_TREE && !!M.land && !M.land[i];
  };
  const n = bushy(x, y - 1), s = bushy(x, y + 1), w = bushy(x - 1, y), e = bushy(x + 1, y);
  const h = (x * 73 + y * 37) & 1023, rnd2 = k => ((h * (k + 3) * 2654435761) >>> 0) % 1000 / 1000;
  const disc = (cx, cy, r, c) => { g.fillStyle = c; for (let dy = -r; dy <= r; dy++) { const hw = Math.round(Math.sqrt(r * r - dy * dy)); g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); } };
  const shape = (c, ins) => {                                                 // 樹叢的外形（ins：往裡縮幾像素，畫裡面那層顏色用）
    disc(X + 8, Y + 8, 8 - ins, c);
    g.fillStyle = c;
    if (w) g.fillRect(X, Y + ins + (n ? -ins : 0), 8, 16 - ins * (n ? 1 : 2) + (s ? ins : 0));
    if (e) g.fillRect(X + 8, Y + ins + (n ? -ins : 0), 8, 16 - ins * (n ? 1 : 2) + (s ? ins : 0));
    if (n) g.fillRect(X + ins + (w ? -ins : 0), Y, 16 - ins * (w ? 1 : 2) + (e ? ins : 0), 8);
    if (s) g.fillRect(X + ins + (w ? -ins : 0), Y + 8, 16 - ins * (w ? 1 : 2) + (e ? ins : 0), 8);
  };
  // 第 233 項：露在外面的那幾邊長一排大小不一的葉團（半徑 3～5），往草地鼓出去 1～4 像素 → 輪廓不再是直線；
  //   凹進去的轉角（兩邊是樹叢、斜角是草地）補一大團 → 一格一格的直角階梯變圓
  const lumps = [];
  const row = (k0, lo, hi, f) => { let p = lo + (rnd2(k0) * 3 | 0), k = k0; while (p <= hi) { const r = 3 + (rnd2(++k) * 3 | 0), b = 1 + (rnd2(++k) * 4 | 0); lumps.push(f(p, b, r)); p += r + 1 + (rnd2(++k) * 3 | 0); } };
  if (!n) row(1, w ? 0 : 4, e ? 15 : 12, (p, b, r) => [X + p, Y - b + r, r]);
  if (!s) row(21, w ? 0 : 4, e ? 15 : 12, (p, b, r) => [X + p, Y + 16 + b - r, r]);
  if (!w) row(41, n ? 0 : 4, s ? 15 : 12, (p, b, r) => [X - b + r, Y + p, r]);
  if (!e) row(61, n ? 0 : 4, s ? 15 : 12, (p, b, r) => [X + 16 + b - r, Y + p, r]);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    if (bushy(x + dx, y) && bushy(x, y + dy) && !bushy(x + dx, y + dy)) lumps.push([X + (dx > 0 ? 16 : 0), Y + (dy > 0 ? 16 : 0), 4 + (rnd2(81 + dx + dy * 3) * 2 | 0)]);
  // 分三層畫（phase 0 暗色外形、1 中間的顏色、2 細節）：所有格子畫完一層才畫下一層 → 鼓出來的葉團不會蓋掉旁邊那格的亮葉子
  if (phase < 0 || phase === 0) {
    if (!s) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + 2, Y + 15, 12, 3); }      // 露在外面的下緣：地上一點影子
    shape('#14281a', 0);
    for (const [lx, ly, r] of lumps) disc(lx, ly, r, '#14281a');
  }
  if (phase < 0 || phase === 1) {
    shape('#1e3c24', 1);
    for (const [lx, ly, r] of lumps) disc(lx, ly, r - 1, '#1e3c24');
    for (const [lx, ly, r] of lumps) { disc(lx - 1, ly - 1, r - 2, '#24482c'); g.fillStyle = '#33603a'; g.fillRect(lx - 2, ly - r + 1, 2, 1); }   // 葉團左上受光
  }
  if (phase >= 0 && phase !== 2) return;
  // 裡面幾團比較亮的葉子＋亮點（左上受光）
  for (let k = 0; k < 3; k++) {
    const cx = X + 4 + (rnd2(10 + k) * 8 | 0), cy = Y + 4 + (rnd2(20 + k) * 8 | 0);
    disc(cx, cy, 2 + (k & 1), '#24482c'); g.fillStyle = '#33603a'; g.fillRect(cx - 1, cy - 2, 2, 1);
  }
  for (let k = 0; k < 5; k++) { g.fillStyle = k % 3 ? '#2e5634' : (k % 2 ? '#46784a' : '#16301c'); g.fillRect(X + 3 + (rnd2(30 + k) * 10 | 0), Y + 3 + (rnd2(40 + k) * 10 | 0), 1, 1); }
  if (h % 9 === 3 && !s) { g.fillStyle = '#3a2614'; g.fillRect(X + 6, Y + 11, 2, 4); g.fillStyle = '#5a3c22'; g.fillRect(X + 6, Y + 11, 1, 4); }   // 偶爾露出一截樹枝
}
function renderOutside(M) {
  const B = OUT_B, W = M.w, H = M.h, OW = (W + 2 * B) * TILE, OH = (H + 2 * B) * TILE;
  const c = document.createElement('canvas'); c.width = OW; c.height = OH;
  const g = c.getContext('2d'), R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const town = M.theme === 'town', pal = town ? ['#3e4632', '#465038', '#363d2c'] : ['#2f4a2b', '#38572f', '#273f22'];
  const X = tx => (tx + B) * TILE, Y = ty => (ty + B) * TILE;            // 地圖座標（格）→ 這張圖上的像素
  const outside = (tx, ty) => tx < 0 || ty < 0 || tx >= W || ty >= H;
  // ① 草地：底色＋小點＋深淺斑塊（8 像素一塊）
  for (let ty = -B; ty < H + B; ty++) for (let tx = -B; tx < W + B; tx++) {
    if (!outside(tx, ty)) { tx = W - 1; continue; }
    R_(X(tx), Y(ty), TILE, TILE, pal[0]);
    for (let k = 0; k < 6; k++) R_(X(tx) + rnd(16), Y(ty) + rnd(16), 1, 1, Math.random() < .5 ? pal[1] : pal[2]);
    for (let sy = 0; sy < TILE; sy += 8) for (let sx = 0; sx < TILE; sx += 8) if (Math.random() < .3)
      R_(X(tx) + sx, Y(ty) + sy, 8, 8, Math.random() < .5 ? 'rgba(255,255,210,.04)' : 'rgba(0,0,0,.08)');
  }
  // ② 馬路往外延伸：地圖最外面那圈（牆的內側）是馬路的地方，柏油一路鋪出去；越往外越破、長草，中間的黃線斷斷續續
  //   第 208 項：只算「有檢查站的出口」（外圍那圈裡面一格是擋路的貨櫃、底下是馬路）；沿著牆內側跑的路、出生點旁沒有檢查站的路不往外鋪
  const roads = [];                                              // [tx, ty, dx, dy]：從哪一格開始、往哪個方向延伸
  for (let x = 1; x < W - 1; x++) { if (edgeExit(M, x, 0)) roads.push([x, -1, 0, -1]); if (edgeExit(M, x, H - 1)) roads.push([x, H, 0, 1]); }
  for (let y = 1; y < H - 1; y++) { if (edgeExit(M, 0, y)) roads.push([-1, y, -1, 0]); if (edgeExit(M, W - 1, y)) roads.push([W, y, 1, 0]); }
  const roadAt = new Set();
  for (const [sx, sy, dx, dy] of roads) for (let d = 0; d < B; d++) {
    const tx = sx + dx * d, ty = sy + dy * d; roadAt.add(tx + ',' + ty);
    R_(X(tx), Y(ty), TILE, TILE, '#2f2f31');
    for (let k = 0; k < 5; k++) R_(X(tx) + rnd(16), Y(ty) + rnd(16), 1, 1, Math.random() < .5 ? '#38383a' : '#28282a');
    if (Math.random() < .12 + d * .06) R_(X(tx) + rnd(12), Y(ty) + rnd(12), 3 + rnd(3), 2 + rnd(3), pal[0]);   // 越往外越多的破洞長草
  }
  // 馬路的邊緣不整齊（草長進來一點），路中間的黃線（只畫在每段路正中間那一條，斷斷續續）
  for (const k of roadAt) {
    const [tx, ty] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (roadAt.has((tx + dx) + ',' + (ty + dy)) || !outside(tx + dx, ty + dy)) continue;
      for (let s = 0; s < TILE; s++) { const depth = 1 + rnd(3); if (dx) R_(dx > 0 ? X(tx) + TILE - depth : X(tx), Y(ty) + s, depth, 1, pal[0]); else R_(X(tx) + s, dy > 0 ? Y(ty) + TILE - depth : Y(ty), 1, depth, pal[0]); }
    }
    const vert = ty < 0 || ty >= H, mid = vert ? !roadAt.has((tx - 1) + ',' + ty) || !roadAt.has((tx + 1) + ',' + ty) : !roadAt.has(tx + ',' + (ty - 1)) || !roadAt.has(tx + ',' + (ty + 1));
    const n = vert ? [-1, 1].filter(o => roadAt.has((tx + o) + ',' + ty)).length : [-1, 1].filter(o => roadAt.has(tx + ',' + (ty + o))).length;
    if (!mid && n === 2 && (vert ? ty : tx) % 2 === 0 && Math.random() < .75) { if (vert) R_(X(tx) + 7, Y(ty) + 3, 2, 8, '#8a7a2a'); else R_(X(tx) + 3, Y(ty) + 7, 8, 2, '#8a7a2a'); }
  }
  // ③ 樹叢、灌木：離牆越遠越密；樹冠往上長，所以樹不能太靠近地圖（不然樹冠會被地圖蓋掉一半）
  const trees = [];
  for (let ty = -B; ty < H + B; ty++) for (let tx = -B; tx < W + B; tx++) {
    if (!outside(tx, ty) || roadAt.has(tx + ',' + ty)) continue;
    const dist = Math.max(-1 - tx, -1 - ty, tx - W, ty - H) + 1;          // 離地圖幾格（1＝緊貼著牆）
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => roadAt.has((tx + a) + ',' + (ty + b)))) continue;   // 路邊留空
    // 第 208 項：緊貼灌木叢外面（3 格內）也種樹，牆外看起來是一片森林；這些樹的樹冠會伸進地圖裡 → 改成每一幀畫（加進 M.trees，和地圖裡的樹一樣）
    const nearWall = dist <= 3;
    if (Math.random() < (nearWall ? .22 : .05 + dist * .035)) {
      if (nearWall) { const bx = X(tx), by = Y(ty); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(bx + 8, by - 4, 24, 14, 0, 0, 7); g.fill(); R_(bx + 5, by, 6, 15, '#2a1c10'); R_(bx + 6, by, 4, 15, '#5a3c22'); M.trees.push({ x: tx, y: ty, v: rnd(4), out: true }); }
      else trees.push([tx, ty]);
    }
    else if (Math.random() < .04 + dist * .02) {                          // 灌木叢
      const bx = X(tx), by = Y(ty);
      R_(bx + 1, by + 12, 14, 3, 'rgba(0,0,0,.3)'); R_(bx + 1, by + 3, 14, 11, '#14281a'); R_(bx + 2, by + 4, 12, 9, '#24482c'); R_(bx + 3, by + 3, 5, 4, '#33603a');
    }
  }
  trees.sort((a, b) => a[1] - b[1]);                                       // 北邊的先畫（南邊的樹冠蓋在前面）
  for (const [tx, ty] of trees) {
    const bx = X(tx), by = Y(ty);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(bx + 8, by - 4, 24, 14, 0, 0, 7); g.fill();
    R_(bx + 5, by, 6, 15, '#2a1c10'); R_(bx + 6, by, 4, 15, '#5a3c22');
    g.drawImage(canopyImg(rnd(CANOPY_COL.length)), bx - 19, by - 38);
  }
  // ④ 越往外越暗：四邊各一條漸層（從牆往外，透明 → 幾乎全黑），四個角落再補暗
  const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(4,6,4,0)'); gr.addColorStop(.45, 'rgba(4,6,4,.35)'); gr.addColorStop(1, 'rgba(4,6,4,.92)');
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
  };
  const L = B * TILE, MW = W * TILE, MH = H * TILE;
  fade(L, 0, 0, 0, 0, 0, L, OH); fade(L + MW, 0, OW, 0, L + MW, 0, L, OH);    // 左、右
  fade(0, L, 0, 0, L, 0, MW, L); fade(0, L + MH, 0, OH, L, L + MH, MW, L);    // 上、下（角落已經被左右蓋過一次）
  for (const [cx, cy] of [[L, L], [L + MW, L], [L, L + MH], [L + MW, L + MH]]) {   // 角落：沿著對角線再暗一點
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, L);
    gr.addColorStop(0, 'rgba(4,6,4,0)'); gr.addColorStop(1, 'rgba(4,6,4,.6)');
    g.fillStyle = gr; g.fillRect(cx < OW / 2 ? 0 : cx, cy < OH / 2 ? 0 : cy, L, L);
  }
  return c;
}
// 把整張地圖先畫到一張「離屏畫布」上，之後每一幀直接貼上去，比較省效能
// ---- 第 168 項：描邊 ----
// 擋路的物件＝黑色描邊；可以穿過的＝比較淡的深灰色描邊
const OUTLINE_BLOCK = [0, 0, 0], OUTLINE_PASS = [74, 74, 80], OUTLINE_HEDGE = [12, 26, 16];   // 第 233 項：森林邊緣＝很深的綠色（像葉子的暗面，不像貼紙）
// 第 169 項：空地上的小擺設（碎磚堆、稻草人、帳篷、營火）——沒有碰撞，格子是空地（T_G），只是 furn 記著要畫什麼
const DECO_FURN = new Set([FURN.RUBBLE, FURN.SCARECROW, FURN.TENT, FURN.CAMPFIRE, FURN.WORK_LIGHT, FURN.SANDBAGS, FURN.FALLEN_FENCE, FURN.ROADBLOCK, FURN.WARNING_SIGN, FURN.FALLEN_CONE, FURN.SHELL_CASINGS, FURN.FLOWER_BED, FURN.HEDGE]);   // 69 警告牌、70 倒下的交通錐、71 彈殼（第 184 項）；75 矮花圃、76 矮灌木（第 185 項）   // 63：死路盡頭的施工路障（第 176 項）   // 62：倒在地上的籬笆（第 175 項）   // 60：檢查哨的工地照明燈、61：沙包（第 173 項）
// 在一張「只有物件、背景透明」的圖層上描邊：不透明的像素（alpha ≥ thr）是物件的外形，
// 外形旁邊（上下左右）不是外形的像素塗成描邊的顏色。半透明的影子、鐵網的網眼不算外形，所以不會被描
function outlineLayer(cv, rgb, thr = 150) {
  const g = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height;
  const img = g.getImageData(0, 0, W, H), d = img.data, solid = new Uint8Array(W * H);
  for (let i = 0, n = W * H; i < n; i++) solid[i] = d[i * 4 + 3] >= thr ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < H - 1 && solid[i + W])) {
      const k = i * 4; d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}
// 路燈（沒有碰撞 → 深灰色描邊）：所有路燈長得一樣，先畫一張描好邊的小圖，地圖上、每一幀蓋在角色前面都用它
let LAMP_SPRITE = null;
function lampSprite() {
  if (LAMP_SPRITE) return LAMP_SPRITE;
  const cv = document.createElement('canvas'); cv.width = 26; cv.height = 34;
  drawLampBody(cv.getContext('2d'), 13, 30); outlineLayer(cv, OUTLINE_PASS);
  return LAMP_SPRITE = cv;
}
function renderMapCanvas(M) {
  const c = document.createElement('canvas'); c.width = M.w * TILE; c.height = M.h * TILE;
  let g = c.getContext('2d');                                // let：畫「高家具的小圖」時會暫時換成別張畫布（第 163 項）
  const town = M.theme === 'town';
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // 地面顏色：[底色, 雜點1, 雜點2]
  const GROUND = town
    ? [['#2f2f31', '#38383a', '#28282a'], ['#5c5b56', '#66655f', '#52514c'], ['#3e4632', '#465038', '#363d2c'], ['#355a2e', '#3e6836', '#2e4f28'], ['#7a6a4c', '#857556', '#6c5d42'], ['#363638', '#3e3e40', '#2e2e30'],
       ['#64645f', '#6e6e69', '#585853'], ['#5a4a34', '#665440', '#4c3e2c'],   // 6 加油站／倉庫貨場水泥地、7 工地泥土
       ['#64645f', '#6e6e69', '#585853'], ['#4e3e2a', '#5a4832', '#423422']]   // 8（沒用到）、9 菜園的田（第 161 項）
    : [['#2f4a2b', '#38572f', '#273f22']];
  function floorTile(X, Y, style) {
    if (style === 1) {                             // 超市：淺色磁磚
      R_(X, Y, TILE, TILE, '#8c908c'); R_(X, Y, 8, 8, '#9aa09b'); R_(X + 8, Y + 8, 8, 8, '#9aa09b');
      R_(X, Y + 15, TILE, 1, '#777b77'); R_(X + 15, Y, 1, TILE, '#777b77');
    } else if (style === 2) {                      // 辦公室：藍灰色地毯
      R_(X, Y, TILE, TILE, '#3e4a5a');
      for (let i = 0; i < 5; i++) px(X + rnd(16), Y + rnd(16), Math.random() < .5 ? '#45536a' : '#36414f');
    } else if (style === 4) {                      // 警察局（第 157 項）：灰藍色的塑膠地磚，一格一格、有點髒
      R_(X, Y, TILE, TILE, '#5e6670'); R_(X, Y, 8, 8, '#646c76'); R_(X + 8, Y + 8, 8, 8, '#646c76');
      R_(X, Y + 15, TILE, 1, '#4a525c'); R_(X + 15, Y, 1, TILE, '#4a525c');
      if (Math.random() < .2) px(X + rnd(16), Y + rnd(16), '#3e464e');
    } else if (style === 3) {                      // 倉庫（第 158 項）：灰色水泥地、油漬、黃色的走道線（每 3 格一條橫線）
      R_(X, Y, TILE, TILE, '#5a5c5c');
      for (let i = 0; i < 6; i++) px(X + rnd(16), Y + rnd(16), Math.random() < .5 ? '#626464' : '#525454');
      if (Math.random() < .06) { g.fillStyle = 'rgba(20,20,24,.3)'; g.beginPath(); g.ellipse(X + 8, Y + 8, 3 + rnd(4), 2 + rnd(2), 0, 0, 7); g.fill(); }
      if (Y / TILE % 3 === 0) { R_(X, Y + 14, TILE, 2, '#b8961e'); if (Math.random() < .2) R_(X + rnd(12), Y + 14, 3, 2, '#5a5c5c'); }   // 走道黃線（有些地方磨掉）
    } else {                                       // 民房、小木屋：木地板
      R_(X, Y, TILE, TILE, '#5a4530');
      g.fillStyle = '#4b3926'; for (let k = 0; k < 4; k++) g.fillRect(X, Y + k * 4 + 3, TILE, 1);
      if (Math.random() < .3) px(X + rnd(16), Y + rnd(16), '#3e2f1f');
    }
  }
  function groundTile(X, Y, z) {
    const pal = GROUND[town ? z : 0];
    R_(X, Y, TILE, TILE, pal[0]);
    for (let i = 0; i < 6; i++) px(X + rnd(16), Y + rnd(16), Math.random() < .5 ? pal[1] : pal[2]);
    if (town && z === 1) { R_(X, Y, TILE, 1, '#4a4945'); R_(X, Y, 1, TILE, '#4a4945'); }   // 人行道的磚縫
    if (town && z === 9) {                                    // 菜園：一條一條的田埂（深淺交錯）＋枯掉的作物
      for (let r = 0; r < TILE; r += 4) { R_(X, Y + r, TILE, 2, '#5c4a32'); R_(X, Y + r + 2, TILE, 1, '#3a2e1e'); }
      for (let k = 0; k < 3; k++) { const cx = X + 2 + rnd(12), cy = Y + 4 * rnd(4); R_(cx, cy - 2, 1, 3, Math.random() < .5 ? '#7a7040' : '#5a6a34'); R_(cx - 1, cy - 2, 1, 1, '#8a8048'); R_(cx + 1, cy - 1, 1, 1, '#6a6a38'); }
    }
  }
  // ---- 第 184、185 項的新物件 ----
  //   擋路（黑框）：64/65 橫的貨櫃、66/67 直的貨櫃、68 沙包牆、72 公園門柱、73 垃圾桶、74 公園地圖告示牌
  //   不擋路（深灰框）：69 警告牌、70 倒下的交通錐、71 彈殼、75 矮花圃、76 矮灌木
  const hsh = (a, b) => (((a * 73856093) ^ (b * 19349663)) & 0x7fffffff);   // 一定是正數（之後用 >> 取位元也不會變負的）
  const CONT_PAL = ['#8a3e2c', '#2c4a6c', '#3c5a3a', '#6c6c66', '#9a6a2a'];
  function extraFurn(X, Y, k, x, y, same) {
    const W = M.w, F = (xx, yy) => M.furn[yy * W + xx];
    const Le = !same(-1, 0), Re = !same(1, 0), dark = '#14120f';
    if (k === FURN.CONTAINER_H || k === FURN.CONTAINER_H2) {                    // 橫的貨櫃（長 5～6 格、深 2 格）：上面那排＝鐵皮屋頂，下面那排＝屋頂尾端＋朝南的正面
      const top = !same(0, -1), yt = top ? y : y - 1;
      let sx = x; while (F(sx - 1, y) === k) sx--; let ex = x; while (F(ex + 1, y) === k) ex++;
      const hv = hsh(sx, yt), col = CONT_PAL[hv % 5], face = shade(col, -.28), stacked = hv % 3 === 0 && ex - sx >= 3;
      if (top) {
        R_(X, Y + 2, TILE, 14, col); for (let i = 1; i < TILE; i += 3) R_(X + i, Y + 2, 1, 14, shade(col, -.12));
        R_(X, Y + 2, TILE, 1, shade(col, .25));
        if (stacked) {                             // 疊兩個：上面那個畫高一點（往上凸出 8 像素）
          const c2 = CONT_PAL[(hv >>> 4) % 5];
          R_(X, Y - 8, TILE, 7, c2); for (let i = 2; i < TILE; i += 3) R_(X + i, Y - 8, 1, 7, shade(c2, -.12)); R_(X, Y - 8, TILE, 1, shade(c2, .25));
          R_(X, Y - 1, TILE, 6, shade(c2, -.28)); for (let i = 0; i < TILE; i += 2) R_(X + i, Y - 1, 1, 6, shade(c2, -.4));
          R_(X, Y + 5, TILE, 1, 'rgba(0,0,0,.35)');
          if (Le) R_(X, Y - 8, 1, 13, dark); if (Re) R_(X + 15, Y - 8, 1, 13, dark);
        }
        if (hsh(x, y) % 4 === 0) R_(X + hsh(x, y) % 11, Y + 6 + hsh(y, x) % 7, 3, 2, '#6a3a1e');   // 鏽斑
        if (Le) R_(X, Y + 2, 1, 14, dark); if (Re) R_(X + 15, Y + 2, 1, 14, dark);
      } else {
        R_(X, Y, TILE, 4, col); for (let i = 1; i < TILE; i += 3) R_(X + i, Y, 1, 4, shade(col, -.12));
        R_(X, Y + 4, TILE, 9, face); for (let i = 0; i < TILE; i += 2) R_(X + i, Y + 4, 1, 9, shade(face, -.15));
        R_(X, Y + 4, TILE, 1, shade(face, -.3)); R_(X, Y + 12, TILE, 1, shade(face, -.35));
        R_(X, Y + 13, TILE, 3, 'rgba(0,0,0,.35)');
        if (x === ((sx + ex) >> 1)) { R_(X + 2, Y + 6, 11, 3, 'rgba(235,232,220,.6)'); R_(X + 4, Y + 7, 7, 1, 'rgba(40,40,40,.5)'); }   // 褪色的編號
        if (Re) { R_(X + 9, Y + 5, 1, 7, shade(face, -.4)); R_(X + 11, Y + 5, 1, 7, '#a8a89c'); R_(X + 13, Y + 5, 1, 7, '#a8a89c'); }   // 尾端的櫃門＋門閂
        if (hsh(x, y) % 5 === 0) { R_(X + 2, Y + 10, 6, 1, '#c84a8a'); R_(X + 4, Y + 9, 1, 2, '#c84a8a'); }   // 噴漆
        if (Le) R_(X, Y, 1, 13, dark); if (Re) R_(X + 15, Y, 1, 13, dark);
      }
    } else if (k === FURN.CONTAINER_V || k === FURN.CONTAINER_V2) {             // 直的貨櫃（寬 2 格、長 5～6 格）：從上面看到的鐵皮屋頂，最南端露出正面
      const left = !same(-1, 0), xl = left ? x : x - 1;
      let sy = y; while (F(x, sy - 1) === k) sy--; let ey = y; while (F(x, ey + 1) === k) ey++;
      const hv = hsh(xl, sy), col = CONT_PAL[hv % 5], face = shade(col, -.28), T0 = y === sy, B0 = y === ey;
      const r0 = Y + (T0 ? 2 : 0), r1 = Y + (B0 ? 7 : 16);
      R_(X, r0, TILE, r1 - r0, col); for (let j = r0 + 1; j < r1; j += 3) R_(X, j, TILE, 1, shade(col, -.12));
      if (T0) R_(X, r0, TILE, 1, shade(col, .25));
      if (B0) { R_(X, Y + 7, TILE, 7, face); for (let i = 0; i < TILE; i += 2) R_(X + i, Y + 7, 1, 7, shade(face, -.15)); R_(X, Y + 14, TILE, 2, 'rgba(0,0,0,.35)');
        if (left) { R_(X + 12, Y + 8, 1, 5, '#a8a89c'); R_(X + 14, Y + 8, 1, 5, '#a8a89c'); } else { R_(X + 1, Y + 8, 1, 5, '#a8a89c'); R_(X + 3, Y + 8, 1, 5, '#a8a89c'); } }
      if (hsh(x, y) % 4 === 0) R_(X + 3 + hsh(x, y) % 8, r0 + 2, 3, 2, '#6a3a1e');
      R_(left ? X : X + 15, r0, 1, (B0 ? Y + 14 : r1) - r0, dark);
    } else if (k === FURN.SANDBAG_WALL) {                         // 沙包牆：三層交錯堆起來的沙包
      R_(X, Y + 13, TILE, 3, 'rgba(0,0,0,.32)');
      for (let r = 0; r < 3; r++) {
        const yy = Y + 9 - r * 4, o = r % 2 ? 4 : 0;
        for (let bx = -o; bx < TILE; bx += 8) {
          const x1 = Math.max(0, bx), x2 = Math.min(TILE, bx + 7); if (x2 <= x1) continue;
          R_(X + x1, yy, x2 - x1, 5, '#a08a5e'); R_(X + x1, yy, x2 - x1, 1, '#c4ae80'); R_(X + x1, yy + 4, x2 - x1, 1, '#6e5e40');
        }
      }
    } else if (k === FURN.WARNING_SIGN) {                         // 警告牌（禁止通行）：柱子＋紅色圓牌＋白色橫槓
      R_(X + 5, Y + 13, 7, 2, 'rgba(0,0,0,.3)');
      R_(X + 7, Y + 2, 2, 12, '#4a4a4e'); R_(X + 7, Y + 2, 1, 12, '#6a6a70');
      g.fillStyle = '#c83228'; g.beginPath(); g.arc(X + 8, Y - 1, 5.5, 0, 7); g.fill();
      R_(X + 4, Y - 2, 9, 2, '#f0f0ec');
      R_(X + 2, Y + 6, 12, 4, '#e8d84a'); R_(X + 3, Y + 7, 10, 1, '#2a2a2a'); R_(X + 3, Y + 8, 7, 1, '#2a2a2a');   // 下面一塊黃色的「檢疫區」小牌
    } else if (k === FURN.FALLEN_CONE) {                         // 倒在地上的交通錐
      R_(X + 3, Y + 11, 11, 2, 'rgba(0,0,0,.3)');
      R_(X + 4, Y + 8, 8, 3, '#e0701e'); R_(X + 2, Y + 9, 2, 1, '#e0701e'); R_(X + 6, Y + 8, 2, 3, '#f0f0ec'); R_(X + 4, Y + 8, 8, 1, '#f09040');
      R_(X + 12, Y + 6, 2, 6, '#2a2a2a');
    } else if (k === FURN.SHELL_CASINGS) {                         // 地上的彈殼（幾顆黃銅色的小點）
      for (let i = 0; i < 6; i++) { const h1 = hsh(x * 7 + i, y * 3 + i); R_(X + 1 + h1 % 13, Y + 2 + (h1 >> 5) % 12, 2, 1, i % 2 ? '#c8a040' : '#8a6a20'); }
    } else if (k === FURN.PARK_PILLAR) {                         // 公園的石柱門柱（往上凸出）
      R_(X + 1, Y + 13, 14, 3, 'rgba(0,0,0,.3)');
      R_(X + 3, Y - 6, 10, 19, '#8a8478'); R_(X + 3, Y - 6, 2, 19, '#a49e90'); R_(X + 11, Y - 6, 2, 19, '#6a645a');
      for (let j = Y - 2; j < Y + 11; j += 4) R_(X + 3, j, 10, 1, '#746e62');
      R_(X + 2, Y - 9, 12, 4, '#b4ae9e'); R_(X + 2, Y - 9, 12, 1, '#ccc6b6'); R_(X + 2, Y - 6, 12, 1, '#5a554c');
      R_(X + 2, Y + 11, 12, 2, '#6a645a');
    } else if (k === FURN.TRASH_BIN) {                         // 垃圾桶（綠色、圓筒）
      R_(X + 3, Y + 12, 10, 3, 'rgba(0,0,0,.3)');
      R_(X + 4, Y + 3, 8, 10, '#3a5a3a'); R_(X + 6, Y + 4, 1, 8, '#2e4a2e'); R_(X + 9, Y + 4, 1, 8, '#2e4a2e'); R_(X + 4, Y + 3, 1, 10, '#4e7a4e');
      R_(X + 3, Y + 1, 10, 3, '#4a6a4a'); R_(X + 3, Y + 1, 10, 1, '#6a8a6a'); R_(X + 5, Y + 2, 6, 1, '#141414');
    } else if (k === FURN.PARK_MAP_SIGN) {                         // 公園地圖告示牌：兩支腳＋木框＋一張小地圖
      R_(X + 2, Y + 12, 12, 3, 'rgba(0,0,0,.3)');
      R_(X + 3, Y + 4, 2, 9, '#4a3a2a'); R_(X + 11, Y + 4, 2, 9, '#4a3a2a');
      R_(X + 1, Y - 5, 14, 10, '#3a2e22'); R_(X + 2, Y - 4, 12, 8, '#d8d4c0');
      R_(X + 3, Y - 3, 4, 3, '#6a9a5a'); R_(X + 9, Y - 3, 3, 2, '#5a8ab0'); R_(X + 7, Y - 3, 1, 6, '#b89a6a'); R_(X + 3, Y + 1, 9, 1, '#b89a6a');
      R_(X + 5, Y + 2, 2, 1, '#c83228'); R_(X + 1, Y + 5, 14, 1, '#2a2018');
    } else if (k === FURN.FLOWER_BED) {                         // 矮花圃：一圈矮磚邊、裡面幾朵小花
      R_(X + 1, Y + 5, 14, 9, '#3a2a1e'); R_(X + 1, Y + 4, 14, 1, '#9a6a4a'); R_(X + 1, Y + 13, 14, 2, '#7a4a34');
      for (let i = 0; i < 6; i++) { const h1 = hsh(x * 5 + i, y * 11 + i), fx = X + 2 + h1 % 12, fy = Y + 6 + (h1 >> 4) % 6;
        R_(fx, fy + 1, 1, 2, '#3a6a2a'); R_(fx, fy, 1, 1, ['#e0d040', '#d84a6a', '#f0f0f0', '#a86ad8'][(h1 >> 8) % 4]); }
    } else if (k === FURN.HEDGE) {                         // 修剪過的矮灌木（一段一段）
      R_(X, Y + 12, TILE, 3, 'rgba(0,0,0,.25)');
      const x0 = X + (Le ? 1 : 0), w0 = TILE - (Le ? 1 : 0) - (Re ? 1 : 0);
      R_(x0, Y + 4, w0, 9, '#2a4a2c'); R_(x0, Y + 4, w0, 3, '#3a6a3a'); R_(x0, Y + 4, w0, 1, '#4a7a46');
      for (let i = 0; i < 4; i++) { const h1 = hsh(x + i, y * 7 + i); R_(X + 1 + h1 % 13, Y + 5 + (h1 >> 4) % 6, 1, 1, i % 2 ? '#56864e' : '#1e3a22'); }
    }
  }
  // 家具（每一格畫一部分）
  function furnTile(X, Y, k, x, y) {
    const same = (dx, dy) => M.furn[(y + dy) * M.w + x + dx] === k;
    if (k >= 64 && k <= 76) return extraFurn(X, Y, k, x, y, same);   // 第 184、185 項
    // 第 137 項：家具都有立體感——頂面（亮）＋朝南的正面（暗）＋腳下的影子；左右相連的家具只在最兩端畫側邊
    const Le = !same(-1, 0), Re = !same(1, 0), sh = (y0, h = 2) => R_(X + (Le ? 1 : 0), y0, TILE - (Le ? 1 : 0) - (Re ? 1 : 0) + (Re ? 1 : 0), h, 'rgba(0,0,0,.32)');
    const box = (top, th, fh, tc, fc) => {                       // 一塊「頂面＋正面」，兩端有深色的邊
      R_(X, Y + top, TILE, th, tc); R_(X, Y + top, TILE, 1, shade(tc, .18));
      R_(X, Y + top + th, TILE, fh, fc); R_(X, Y + top + th, TILE, 1, shade(fc, -.25));
      if (Le) R_(X, Y + top, 1, th + fh, '#14120f'); if (Re) R_(X + 15, Y + top, 1, th + fh, '#14120f');
    };
    const isF = (dx, dy) => { const f = M.furn[(y + dy) * M.w + x + dx]; return M.t[(y + dy) * M.w + x + dx] === T_FURN && (f === FURN.FENCE || f === FURN.GATE_POST); };
    if (k === FURN.WORK_LIGHT) {                                // 第 173 項：檢查哨的工地照明燈（三腳架＋燈頭；晚上亮著）
      R_(X + 4, Y + 13, 9, 2, 'rgba(0,0,0,.3)');
      R_(X + 3, Y + 6, 1, 8, '#3a3c40'); R_(X + 12, Y + 6, 1, 8, '#3a3c40'); R_(X + 8, Y + 6, 1, 9, '#3a3c40');   // 三腳架
      R_(X + 7, Y - 8, 2, 15, '#4a4e54'); R_(X + 7, Y - 8, 1, 15, '#7a7e86');                                      // 立桿
      R_(X + 3, Y - 12, 10, 5, '#2a2c30'); R_(X + 4, Y - 11, 8, 3, '#f4ecc8'); R_(X + 4, Y - 11, 8, 1, '#fffbe8');   // 燈頭（亮著的燈面）
      R_(X + 10, Y + 9, 5, 4, '#c8a020'); R_(X + 10, Y + 9, 5, 1, '#e0c040');                                       // 小發電機
    } else if (k === FURN.ROADBLOCK) {                         // 第 176 項：死路盡頭的施工路障（紅白條紋的橫板＋兩隻腳；裝飾，走得過去）
      const hz = same(-1, 0) || same(1, 0) || !(same(0, -1) || same(0, 1));
      if (hz) {
        R_(X, Y + 12, TILE, 2, 'rgba(0,0,0,.25)');
        R_(X + 2, Y + 8, 1, 5, '#3a3a3e'); R_(X + 13, Y + 8, 1, 5, '#3a3a3e');                                   // 腳
        for (let k2 = 0; k2 < TILE; k2++) R_(X + k2, Y + 4, 1, 4, ((k2 + x * 16) & 7) < 4 ? '#d8342a' : '#f0f0ec');   // 紅白橫板
        R_(X, Y + 4, TILE, 1, 'rgba(255,255,255,.3)');
        if ((x + y) % 3 === 0) { R_(X + 6, Y + 1, 2, 2, '#f0a020'); R_(X + 6, Y + 3, 2, 1, '#3a3a3e'); }       // 警示燈
      } else {
        R_(X + 10, Y, 2, TILE, 'rgba(0,0,0,.25)');
        for (let k2 = 0; k2 < TILE; k2++) R_(X + 6, Y + k2, 3, 1, ((k2 + y * 16) & 7) < 4 ? '#d8342a' : '#f0f0ec');
        R_(X + 4, Y + 2, 7, 1, '#3a3a3e'); R_(X + 4, Y + 13, 7, 1, '#3a3a3e');
      }
    } else if (k === FURN.FALLEN_FENCE) {                         // 第 175 項：倒在地上的籬笆（木樁斜躺、橫木散開；走得過去）
      R_(X + 1, Y + 11, 14, 2, 'rgba(0,0,0,.25)');
      R_(X + 1, Y + 8, 13, 2, '#7a5a34'); R_(X + 1, Y + 8, 13, 1, '#9a7a4a');
      R_(X + 3, Y + 4, 2, 7, '#6a4a2a'); R_(X + 10, Y + 6, 4, 2, '#6a4a2a'); R_(X + 6, Y + 11, 6, 1, '#8a6a40');
    } else if (k === FURN.SANDBAGS) {                         // 第 173 項：沙包（疊兩層，裝飾，不擋路）
      R_(X + 1, Y + 13, 15, 2, 'rgba(0,0,0,.3)');
      for (const [bx2, by2] of [[1, 8], [8, 8], [4, 3]]) { R_(X + bx2, Y + by2, 7, 5, '#a8946a'); R_(X + bx2, Y + by2, 7, 1, '#c8b488'); R_(X + bx2, Y + by2 + 4, 7, 1, '#7a6a48'); R_(X + bx2 + 3, Y + by2 + 1, 1, 3, '#8a7a54'); }
    } else if (k === FURN.RUBBLE) {                         // 第 161 項：碎磚堆（倒塌房子的瓦礫）
      R_(X + 1, Y + 12, 15, 3, 'rgba(0,0,0,.3)');
      for (const [bx2, by2, w2, h2, c2] of [[2, 7, 6, 5, '#8a5a44'], [7, 5, 6, 6, '#7a7a74'], [4, 3, 5, 4, '#9a6a50'], [10, 9, 5, 4, '#6a4a3a'], [1, 10, 4, 3, '#8a8a84']]) {
        R_(X + bx2, Y + by2, w2, h2, c2); R_(X + bx2, Y + by2, w2, 1, shade(c2, .2)); R_(X + bx2, Y + by2 + h2 - 1, w2, 1, shade(c2, -.3));
      }
      R_(X + 12, Y + 2, 1, 6, '#5a5e62'); R_(X + 11, Y + 2, 3, 1, '#5a5e62');                   // 露出來的鋼筋
    } else if (k === FURN.SCARECROW) {                         // 稻草人：十字木架、稻草身體、破帽子
      R_(X + 5, Y + 13, 7, 2, 'rgba(0,0,0,.3)');
      R_(X + 7, Y - 4, 2, 18, '#6a4a2a'); R_(X + 2, Y + 1, 12, 2, '#6a4a2a');
      R_(X + 5, Y + 1, 6, 7, '#8a6a3a'); R_(X + 5, Y + 3, 6, 1, '#c8a850');
      R_(X + 1, Y + 2, 2, 3, '#d8c070'); R_(X + 13, Y + 2, 2, 3, '#d8c070');                   // 手上露出來的稻草
      R_(X + 6, Y - 5, 4, 4, '#d8c890'); R_(X + 4, Y - 7, 8, 2, '#3a3028'); R_(X + 6, Y - 9, 4, 2, '#3a3028');   // 頭＋帽子
    } else if (k === FURN.TENT) {                         // 帳篷（2 格）
      // 第 210 項：三種帳篷（A 字帳、圓頂帳、帆布棚），依位置固定一種，顏色也有好幾種 → 營地裡不會每頂都一樣
      //   整頂帳篷在左邊那格一次畫完（寬 32 像素，往上多 5 像素）；右邊那格不畫
      let run = 0; while (run < 8 && same(-run - 1, 0)) run++;   // 往左數有幾格帳篷：奇數＝右半格（兩頂並排也分得開）
      if (run % 2) { /* 右半格：左邊那格已經畫了 */ }
      else {
        // 第 211 項：每一種都有「完好」和兩種損壞的樣子（dmg 0 完好、1、2），依位置固定
        const kind = (x * 7 + y * 13) % 3, ci = (x * 5 + y * 3) % 4, hole = (x + y) % 3 === 0, dmg = (x * 3 + y * 7 + (x * y) % 5) % 3;   // 和 kind 分開算（不然每種帳篷只會有一種損壞）
        const stake = (sx, sy) => { R_(sx, sy, 1, 2, '#3a2a1a'); };
        const rope = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let s = 0; s <= n; s += 2) px(Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), '#b8b098'); };
        const tear = (tx, ty, w, h) => {                   // 破口：不規則的黑洞＋邊緣翻起來的亮色碎布
          for (let r = 0; r < h; r++) { const a = (r * 7 + x) % 3 - 1, b = (r * 5 + y) % 3 - 1; R_(tx + 1 + a, ty + r, Math.max(1, w - 2 - a + b), 1, '#1a1a14'); }
        };
        if (kind === 0) {                                  // A 字帳：正面一個大三角形，左邊受光；中間三角形的門，門簾往兩邊綁起來
          const col = ['#5a6a3a', '#3a5a7a', '#8a5a2a', '#7a4a3a'][ci], lt = shade(col, .18), dk = shade(col, -.3);
          if (dmg === 2) {                                 // 損壞 2：整頂塌下來，皺成一團平平的帆布，一根斷掉的營柱斜斜戳出來
            R_(X + 1, Y + 12, 30, 3, 'rgba(0,0,0,.3)');
            for (let r = 0; r < 9; r++) { const half = 5 + Math.round(r * 10 / 8), yy = Y + 5 + r; R_(X + 16 - half, yy, half, 1, lt); R_(X + 16, yy, half, 1, col); }
            for (const fx of [X + 8, X + 13, X + 19, X + 24]) R_(fx, Y + 7 + (fx % 3), 1, 6 - (fx % 3), dk);   // 皺摺
            R_(X + 11, Y + 5, 6, 1, dk); R_(X + 3, Y + 13, 26, 1, dk);
            for (let s = 0; s < 8; s++) R_(X + 6 - s, Y + 6 - s, 2, 1, '#6a4a2a');      // 斷掉的營柱（往左上戳出來）
            px(X - 1, Y - 1, '#8a6a40');
            for (let s = 0; s < 7; s++) px(X + 25 + s, Y + 13 + (s % 2), '#b8b098');     // 鬆掉、垂在地上的營繩
            stake(X + 31, Y + 13); R_(X + 1, Y + 14, 3, 1, '#3a2a1a');                    // 一根營釘倒在地上
          } else {
            R_(X + 2, Y + 13, 28, 3, 'rgba(0,0,0,.3)');
            const sagR = dmg === 1;                         // 損壞 1：右半邊的營繩斷了 → 右邊塌下去一截，帆布破一個大洞，右邊的門簾鬆開垂下來
            for (let r = 0; r < 19; r++) {
              const half = Math.round(r * 13 / 18), yy = Y - 5 + r;
              R_(X + 16 - half, yy, half, 1, lt);
              if (!sagR || r >= 5) R_(X + 16, yy, sagR ? Math.max(0, half - Math.round((18 - r) * .25)) : half, 1, col);
            }
            R_(X + 15, Y - 5, 2, 4, dk);                                                   // 頂端（脊的前端）
            for (let r = 8; r < 19; r++) { const half = Math.round((r - 8) * 5 / 10); R_(X + 16 - half, Y - 5 + r, half * 2, 1, '#1a1a14'); }   // 門（三角形開口）
            R_(X + 9, Y + 10, 3, 4, dk);
            if (sagR) { R_(X + 17, Y + 4, 3, 10, shade(col, -.12)); R_(X + 17, Y + 4, 1, 10, dk); }   // 鬆開垂下來的門簾
            else R_(X + 20, Y + 10, 3, 4, dk);                                             // 綁起來的門簾
            R_(X + 3, Y + 13, 26, 1, dk);                                                  // 下緣
            rope(X + 7, Y + 3, X, Y + 13); stake(X, Y + 13);
            if (sagR) {
              tear(X + 20, Y + 1, 6, 5); R_(X + 22, Y + 6, 3, 3, lt); px(X + 23, Y + 9, lt);   // 大破洞＋垂下來的碎布
              for (let s = 0; s < 5; s++) px(X + 26 + s, Y + 12 + (s % 2), '#b8b098');    // 斷掉的營繩
              R_(X + 29, Y + 14, 3, 1, '#3a2a1a');                                         // 營釘倒在地上
            } else {
              rope(X + 25, Y + 3, X + 31, Y + 13); stake(X + 31, Y + 13);
              if (hole) { R_(X + 21, Y + 3, 3, 3, shade(col, .32)); px(X + 21, Y + 3, dk); px(X + 23, Y + 5, dk); }   // 補丁
            }
          }
        } else if (kind === 1) {                           // 圓頂帳：半圓形，兩根交叉的營柱（亮線），下面一個圓弧形的門、拉鍊拉開一半
          const col = ['#c86a2a', '#3a6a8a', '#6a7a3a', '#8a8a7a'][ci], lt = shade(col, .2), dk = shade(col, -.32);
          R_(X + 2, Y + 13, 28, 3, 'rgba(0,0,0,.3)');
          const cx = X + 16, cave = dmg === 1, top = Y - 2 + (cave ? 3 : 0), Hh = cave ? 13 : 16;
          for (let r = 0; r < Hh; r++) {
            const dy = (Hh - r) / Hh, half = Math.round(14 * Math.sqrt(Math.max(0, 1 - dy * dy * .92)));
            R_(cx - half, top + r, half, 1, r < 4 ? lt : shade(col, .08)); R_(cx, top + r, half, 1, r < 3 ? lt : col);
            if (r > 2 && !cave) { px(cx - Math.round(half * .55), top + r, shade(col, .35)); px(cx + Math.round(half * .55), top + r, shade(col, .35)); }   // 營柱
          }
          if (cave) {                                      // 損壞 1：營柱斷了，頂部凹陷下去（一圈深色的凹痕），斷掉的營柱從旁邊戳出來
            for (let r = 0; r < 4; r++) R_(cx - 7 + r, top + 1 + r, 14 - r * 2, 1, r < 2 ? dk : shade(col, -.15));
            px(cx - 9, top + 6, shade(col, .35)); px(cx + 9, top + 6, shade(col, .35)); px(cx - 11, top + 9, shade(col, .35)); px(cx + 11, top + 9, shade(col, .35));
            for (let s = 0; s < 6; s++) px(cx + 8 + s, top + 1 - (s >> 1), '#9a9a90');      // 斷掉、戳出來的營柱
            tear(cx - 10, Y + 5, 4, 3);
          }
          R_(cx - 14, Y + 13, 28, 1, dk);
          for (let r = 0; r < 9; r++) { const half = Math.round(5 * Math.sqrt(1 - ((8 - r) / 9) ** 2)); R_(cx - half, Y + 5 + r, half * 2, 1, r < 2 ? dk : '#1a1a14'); }   // 門
          R_(cx + 2, Y + 6, 4, 8, shade(col, -.12)); R_(cx + 2, Y + 6, 1, 8, dk);          // 拉鍊拉開的門片（垂在右邊）
          stake(X + 1, Y + 13); stake(X + 30, Y + 13);
          if (dmg === 2) {                                 // 損壞 2：被火燒過——幾塊燒黑的焦痕（邊緣焦褐色）、一個燒穿的大洞、地上一圈灰燼
            R_(X + 3, Y + 14, 26, 1, 'rgba(30,26,22,.55)');
            for (const [bx, by, sz] of [[cx - 9, Y + 4, 3], [cx + 8, Y + 1, 4], [cx - 2, Y + 1, 2]]) {   // 焦痕：不規則的一塊，中間黑、外圈焦褐色的斑點
              for (let r = -sz; r <= sz; r++) { const w = sz - Math.abs(r) + 1 + ((r + bx) & 1); R_(bx - w, by + r, w * 2, 1, Math.abs(r) === sz ? '#5a3a22' : '#1e1a16'); }
              for (let s = 0; s < 5; s++) px(bx - sz - 1 + ((s * 7 + bx) % (sz * 2 + 3)), by - sz + ((s * 5) % (sz * 2 + 1)), '#4a2e1a');
            }
            tear(cx + 7, Y, 4, 3);                                                         // 燒穿的洞
            px(cx + 7, Y + 3, '#c85a1a'); px(cx + 10, Y - 1, '#8a3a12');                  // 還沒熄乾淨的焦紅色
          } else if (hole && !cave) { R_(cx - 9, Y + 4, 2, 2, '#1a1a14'); px(cx - 10, Y + 4, dk); }   // 破洞
        } else {                                           // 帆布棚：兩根木棍撐起一片斜斜的帆布，底下陰影裡放著睡袋和背包
          const col = ['#3a5a8a', '#4a6a3a', '#8a9098', '#b86a2a'][ci], lt = shade(col, .2), dk = shade(col, -.3);
          const bag = ['#4a5a7a', '#7a3a2a', '#5a6a3a', '#6a5a7a'][(ci + 1) % 4];
          R_(X + 3, Y + 4, 26, 10, 'rgba(0,0,0,.42)');                                     // 棚子底下的陰影
          if (dmg === 2) {                                 // 損壞 2：東西被翻過——睡袋被拖出來、背包倒在外面、罐頭散落
            R_(X + 9, Y + 9, 14, 4, bag); R_(X + 9, Y + 9, 14, 1, shade(bag, .25)); R_(X + 18, Y + 10, 5, 3, shade(bag, .12));
            R_(X + 26, Y + 11, 5, 4, '#3a4a2a'); R_(X + 26, Y + 11, 5, 1, '#5a6a3a'); R_(X + 25, Y + 13, 2, 1, '#2a3a1e');   // 倒在棚子外面的背包
            px(X + 4, Y + 12, '#9a9a90'); px(X + 6, Y + 13, '#b8b8b0'); px(X + 24, Y + 14, '#9a9a90');   // 散落的罐頭
          } else {
            R_(X + 6, Y + 7, 14, 5, bag); R_(X + 6, Y + 7, 14, 1, shade(bag, .25)); R_(X + 6, Y + 11, 14, 1, shade(bag, -.3));   // 攤開的睡袋（顏色和帆布不同）
            R_(X + 11, Y + 8, 9, 1, shade(bag, -.2)); R_(X + 16, Y + 8, 4, 3, shade(bag, .12));   // 拉鍊（翻開的一角）
            R_(X + 6, Y + 8, 3, 3, '#c8c0a0'); px(X + 6, Y + 10, '#9a927a');              // 枕頭
            R_(X + 21, Y + 7, 4, 5, '#3a4a2a'); R_(X + 21, Y + 7, 4, 1, '#5a6a3a');       // 背包
          }
          R_(X + 4, Y + 1, 1, 13, '#5a3c22');                                              // 左邊的木棍
          if (dmg === 1) {                                 // 損壞 1：右邊的木棍斷了倒在地上 → 帆布右半邊垂到地面
            for (let s = 0; s < 9; s++) px(X + 22 + s, Y + 13 + (s > 4 ? 1 : 0), '#5a3c22');   // 倒在地上的木棍
            for (let c = 0; c < 28; c++) { const sag = Math.max(0, c - 9), t0 = Y - 4 + Math.round(sag * .75); R_(X + 2 + c, t0, 1, 6 + Math.round(sag * .2), sag < 4 ? col : shade(col, -.12)); R_(X + 2 + c, t0, 1, 1, c < 12 ? lt : col); }
            R_(X + 2, Y + 2, 9, 1, dk);
            for (let c = 9; c < 28; c += 1) px(X + 2 + c, Y - 4 + Math.round(Math.max(0, c - 9) * .75) + 5 + Math.round(Math.max(0, c - 9) * .2), dk);   // 垂下來那邊的下緣
            px(X + 4, Y - 3, '#c8c0a0'); px(X + 16, Y + 1, '#c8c0a0');
            rope(X + 2, Y - 3, X, Y + 6); stake(X, Y + 6);
          } else {
            R_(X + 27, Y + 1, 1, 13, '#5a3c22');                                           // 右邊的木棍
            if (dmg === 2) {                               // 損壞 2：帆布被撕成一條一條垂下來，中間破了大洞
              R_(X + 2, Y - 4, 28, 2, lt);
              const len = [5, 3, 6, 2, 4, 6, 1, 3, 5, 2, 6, 4, 3, 5];
              for (let s = 0; s < 14; s++) if (len[s] > 1) R_(X + 2 + s * 2, Y - 2, 2, len[s], s % 3 ? col : shade(col, -.15));
              tear(X + 12, Y - 3, 6, 2);
              px(X + 4, Y - 3, '#c8c0a0'); px(X + 27, Y - 3, '#c8c0a0');
            } else {
              for (let r = 0; r < 7; r++) { R_(X + 2, Y - 4 + r, 28, 1, r < 2 ? lt : col); if (r === 6) R_(X + 10, Y + 3, 12, 1, col); }   // 帆布（中間下垂一點）
              R_(X + 2, Y + 2, 8, 1, dk); R_(X + 22, Y + 2, 8, 1, dk); R_(X + 10, Y + 3, 12, 1, dk);   // 前緣
              for (const gx of [X + 4, X + 16, X + 27]) px(gx, Y - 3, '#c8c0a0');          // 扣環
              if (hole) R_(X + 18, Y - 2, 3, 2, '#1a1a14');                                // 破洞
            }
            rope(X + 2, Y - 3, X, Y + 6); rope(X + 29, Y - 3, X + 31, Y + 6); stake(X, Y + 6); stake(X + 31, Y + 6);
          }
        }
      }
    } else if (k === FURN.CAMPFIRE) {                         // 熄掉的營火：一圈石頭＋燒黑的木頭＋灰
      for (let a = 0; a < 8; a++) R_(X + 8 + Math.round(Math.cos(a / 8 * 6.283) * 5) - 1, Y + 9 + Math.round(Math.sin(a / 8 * 6.283) * 3) - 1, 3, 2, '#7a7a74');
      R_(X + 5, Y + 7, 7, 4, '#3a3a38'); R_(X + 5, Y + 8, 7, 1, '#2a1a10'); R_(X + 7, Y + 6, 1, 5, '#2a1a10'); R_(X + 9, Y + 9, 1, 1, '#8a3a1a');
    } else if (k === FURN.GARDEN_FENCE) {                         // 第 169 項：菜園的矮木籬笆——木樁＋兩條橫木（直的那邊畫成一排木樁）
      // 第 205 項：看上下左右哪幾邊接著籬笆。只有左右＝橫的、只有上下＝直的；兩個方向都有（轉角、T 字）＝中間一根粗木樁，橫木／直木只往有接的那幾邊伸
      //   籬笆排成 2×2 一塊時（田的邊緣一次縮兩格），那一塊裡上下相接的不算（不然會畫成一個小方框）
      const fenceAt = (dx, dy) => same(dx, dy);
      const sq = (dy, sx) => fenceAt(sx, 0) && fenceAt(sx, dy);                        // 往 dy 那邊接、旁邊（sx）也是兩格籬笆
      const cN = fenceAt(0, -1) && !sq(-1, -1) && !sq(-1, 1), cS = fenceAt(0, 1) && !sq(1, -1) && !sq(1, 1);
      const cW = fenceAt(-1, 0), cE = fenceAt(1, 0);
      const hz = cW || cE || !(cN || cS);
      if ((cW || cE) && (cN || cS)) {                             // 轉角、T 字、十字
        const rail = (x0, y0, w, h, hzr) => { R_(x0, y0, w, h, '#8a6a40'); if (hzr) R_(x0, y0, w, 1, '#a8885a'); else R_(x0, y0, 1, h, '#a8885a'); };
        if (cW) { R_(X, Y + 13, 8, 2, 'rgba(0,0,0,.25)'); rail(X, Y + 5, 8, 2, true); R_(X, Y + 9, 8, 2, '#7a5a34'); }
        if (cE) { R_(X + 8, Y + 13, 8, 2, 'rgba(0,0,0,.25)'); rail(X + 8, Y + 5, 8, 2, true); R_(X + 8, Y + 9, 8, 2, '#7a5a34'); }
        if (cN) { R_(X + 9, Y, 2, 8, 'rgba(0,0,0,.25)'); rail(X + 6, Y, 2, 8, false); }
        if (cS) { R_(X + 9, Y + 8, 2, 8, 'rgba(0,0,0,.25)'); rail(X + 6, Y + 8, 2, 8, false); }
        R_(X + 5, Y + 13, 5, 2, 'rgba(0,0,0,.3)');
        R_(X + 5, Y + 2, 4, 11, '#6a4a2a'); R_(X + 5, Y + 2, 4, 1, '#9a7a4a'); R_(X + 5, Y + 2, 1, 11, '#7a5a34');   // 轉角的粗木樁
      } else if (hz) {
        R_(X, Y + 13, TILE, 2, 'rgba(0,0,0,.25)');
        R_(X, Y + 5, TILE, 2, '#8a6a40'); R_(X, Y + 9, TILE, 2, '#7a5a34'); R_(X, Y + 5, TILE, 1, '#a8885a');
        for (const px3 of [2, 11]) { R_(X + px3, Y + 2, 3, 11, '#6a4a2a'); R_(X + px3, Y + 2, 3, 1, '#9a7a4a'); }
      } else {
        R_(X + 9, Y, 2, TILE, 'rgba(0,0,0,.25)');
        R_(X + 6, Y, 2, TILE, '#8a6a40'); R_(X + 6, Y, 1, TILE, '#a8885a');
        for (const py3 of [1, 9]) { R_(X + 5, Y + py3, 4, 5, '#6a4a2a'); R_(X + 5, Y + py3, 4, 1, '#9a7a4a'); }
      }
    } else if (k === FURN.POLICE_FENCE) {                         // 第 157 項：警察局的圍牆——矮水泥牆＋上面一排黑色鐵欄杆
      const hz = !(same(0, -1) || same(0, 1)) || same(-1, 0) || same(1, 0);
      if (hz) {
        R_(X, Y + 12, TILE, 3, 'rgba(0,0,0,.3)'); R_(X, Y + 7, TILE, 6, '#9a9a94'); R_(X, Y + 7, TILE, 1, '#c0c0b8');
        R_(X, Y - 3, TILE, 1, '#1e1e22'); for (let k2 = 1; k2 < TILE; k2 += 3) R_(X + k2, Y - 3, 1, 10, '#2a2a30');
      } else {
        R_(X + 4, Y, 8, TILE, '#9a9a94'); R_(X + 4, Y, 2, TILE, '#c0c0b8'); R_(X + 11, Y, 1, TILE, 'rgba(0,0,0,.3)');
        for (let k2 = 1; k2 < TILE; k2 += 3) R_(X + 6, Y + k2, 4, 1, '#2a2a30');
      }
    } else if (k === FURN.GUN_RACK) {                         // 槍架（槍械室）：牆邊的鐵架子，上面掛著幾把槍的輪廓（大多被拿走了）
      sh(Y + 14); R_(X, Y - 6, TILE, 20, '#1a1c20'); R_(X + 1, Y - 5, 14, 18, '#3a4048'); R_(X + 1, Y - 5, 14, 1, '#5a6068');
      for (const gx2 of [3, 8, 12]) if ((gx2 + x) % 3) { R_(X + gx2, Y - 3, 1, 12, '#15161a'); R_(X + gx2 - 1, Y + 5, 2, 3, '#15161a'); } else R_(X + gx2, Y - 3, 1, 12, 'rgba(0,0,0,.25)');   // 槍（或空掉的位置）
      R_(X, Y + 9, TILE, 4, '#2a2e34');
    } else if (k === FURN.FENCE) {                         // 第 158 項：鐵網——細細的柱子＋上面的橫桿＋菱形網眼（看得穿）；斷掉的那一端網子往外翻開
      const hz = isF(-1, 0) || isF(1, 0) || !(isF(0, -1) || isF(0, 1)), vt = isF(0, -1) || isF(0, 1);
      const mesh = 'rgba(170,178,184,.55)';
      if (hz) {
        R_(X, Y + 13, TILE, 2, 'rgba(0,0,0,.25)');                                         // 影子
        for (let k2 = 0; k2 < TILE; k2 += 3) { R_(X + k2, Y + 1 + (k2 % 6 ? 1 : 0), 1, 12, mesh); }
        for (let r = 3; r < 13; r += 3) R_(X, Y + r, TILE, 1, 'rgba(150,158,164,.35)');
        R_(X, Y, TILE, 1, '#8a9298'); R_(X, Y + 12, TILE, 1, '#5a6268');                  // 上下的橫桿
        if (x % 2 === 0) { R_(X + 7, Y - 2, 2, 15, '#5a6268'); R_(X + 7, Y - 2, 1, 15, '#9aa2a8'); }   // 柱子
        for (const d of [-1, 1]) if (!isF(d, 0) && !vt) {                                 // 破洞那一邊：網子捲起來、往外翻
          const ex = d < 0 ? X : X + 12;
          R_(ex, Y + 2, 4, 3, 'rgba(170,178,184,.7)'); R_(ex + (d < 0 ? 0 : 1), Y + 6, 3, 6, 'rgba(120,128,134,.6)'); R_(ex + (d < 0 ? 1 : 2), Y + 13, 3, 2, 'rgba(170,178,184,.5)');
        }
      }
      if (vt) {
        R_(X + 10, Y, 2, TILE, 'rgba(0,0,0,.25)');
        for (let k2 = 0; k2 < TILE; k2 += 3) R_(X + 5, Y + k2, 5, 1, mesh);
        R_(X + 6, Y, 1, TILE, '#8a9298'); R_(X + 9, Y, 1, TILE, '#5a6268');
        if (y % 2 === 0) { R_(X + 6, Y + 6, 4, 3, '#5a6268'); R_(X + 6, Y + 6, 4, 1, '#9aa2a8'); }
        for (const d of [-1, 1]) if (!isF(0, d) && !hz) { const ey = d < 0 ? Y : Y + 11; R_(X + 3, ey, 4, 4, 'rgba(170,178,184,.7)'); R_(X + 9, ey + 1, 3, 3, 'rgba(120,128,134,.6)'); }
      }
    } else if (k === FURN.GATE_POST) {                         // 大門的門柱（方形水泥柱＋黃黑警示條）
      R_(X + 3, Y + 13, 12, 3, 'rgba(0,0,0,.35)');
      R_(X + 3, Y - 6, 10, 19, '#1a1a1a'); R_(X + 4, Y - 5, 8, 4, '#a8a8a0'); R_(X + 4, Y - 1, 8, 13, '#7a7a74');
      for (let r = 0; r < 12; r += 4) { R_(X + 4, Y + r, 8, 2, '#e0b020'); R_(X + 4, Y + r + 2, 8, 2, '#222'); }
    } else if (k === FURN.FORKLIFT) {                         // 堆高機（2 格）：左邊是貨叉＋門架，右邊是駕駛座＋配重；黃色車身
      const L1 = !same(-1, 0);
      R_(X, Y + 13, TILE, 2, 'rgba(0,0,0,.35)');
      if (L1) {
        R_(X + 1, Y + 10, 9, 2, '#3a3a3a'); R_(X + 1, Y + 6, 9, 1, '#4a4a4a');           // 貨叉
        R_(X + 10, Y - 6, 3, 18, '#2a2a2a'); R_(X + 11, Y - 6, 1, 18, '#5a5a5a');         // 門架（高）
        if ((x + y) % 2) { R_(X, Y + 2, 10, 8, '#8a6a3a'); R_(X, Y + 2, 10, 1, '#a8885a'); R_(X, Y + 9, 10, 1, '#5a4224'); }   // 叉子上的棧板＋箱子
        R_(X + 13, Y + 3, 3, 10, '#d8a820');
      } else {
        R_(X, Y + 3, 13, 10, '#d8a820'); R_(X, Y + 3, 13, 1, '#f0c840'); R_(X, Y + 9, 13, 4, '#a87e14');   // 車身
        R_(X + 1, Y - 4, 1, 8, '#2a2a2a'); R_(X + 9, Y - 4, 1, 8, '#2a2a2a'); R_(X + 1, Y - 5, 9, 2, '#3a3a3a');   // 護頂架
        R_(X + 3, Y + 1, 4, 3, '#1e1e1e');                                                // 座椅
        R_(X + 10, Y + 4, 5, 8, '#5a5a5a'); R_(X + 10, Y + 4, 5, 1, '#7a7a7a');           // 配重
        for (const wx of [1, 9]) { R_(X + wx, Y + 11, 5, 4, '#111'); R_(X + wx + 1, Y + 12, 3, 1, '#3a3a3a'); }   // 輪子
      }
    } else if (k === FURN.RACK) {                         // 高貨架（倉庫）：橘色的立柱、藍色的橫樑，一層一層放著紙箱、包膜的棧板
      sh(Y + 14); R_(X, Y - 8, TILE, 22, '#1a1c20');
      R_(X, Y - 8, TILE, 3, '#4a6a9a'); R_(X, Y - 8, TILE, 1, '#6a8aba');                  // 最上面的橫樑（頂面）
      for (const ry of [-5, 2]) {
        const c = (x * 7 + y * 3 + ry) % 3;
        R_(X + 1, Y + ry, 14, 6, c === 0 ? '#b08a50' : c === 1 ? '#c8c0b0' : '#9a7a48'); R_(X + 1, Y + ry, 14, 1, 'rgba(255,255,255,.2)');
        if (c === 1) for (let k2 = 2; k2 < 14; k2 += 4) R_(X + k2, Y + ry + 1, 1, 5, 'rgba(255,255,255,.25)');   // 包膜的反光
        else R_(X + 7, Y + ry, 2, 6, '#d8c890');                                          // 膠帶
        R_(X, Y + ry + 6, TILE, 1, '#4a6a9a');                                             // 橫樑
      }
      R_(X, Y + 9, TILE, 4, '#3a3a3e');
      if (!same(-1, 0)) R_(X, Y - 8, 2, 22, '#d8701e'); if (!same(1, 0)) R_(X + 14, Y - 8, 2, 22, '#d8701e');   // 立柱
      if (x % 3 === 0) R_(X + 7, Y - 8, 2, 22, '#d8701e');
    } else if (k === FURN.PALLET) {                         // 棧板：木頭棧板上疊著紙箱或包膜的貨
      R_(X + 1, Y + 13, 15, 2, 'rgba(0,0,0,.3)');
      R_(X + 1, Y + 10, 14, 3, '#8a6a3e'); R_(X + 3, Y + 12, 2, 1, '#2a1e10'); R_(X + 11, Y + 12, 2, 1, '#2a1e10');
      const c = (x * 5 + y) % 3;
      if (c < 2) { R_(X + 2, Y + 2, 12, 8, c ? '#c8c0b0' : '#b08a50'); R_(X + 2, Y + 2, 12, 2, c ? '#e0dad0' : '#c8a46a'); R_(X + 2, Y + 6, 12, 1, 'rgba(0,0,0,.2)'); }
      else { R_(X + 2, Y + 6, 6, 4, '#b08a50'); R_(X + 8, Y + 7, 5, 3, '#9a7a48'); }
    } else if (k === FURN.WORKBENCH) {                         // 工作台：桌面＋虎鉗、扳手、牆上掛的工具
      sh(Y + 14); box(3, 4, 7, '#6a5a44', '#4a3e2c');
      R_(X + 3, Y + 1, 4, 3, '#4a4e54'); R_(X + 4, Y, 2, 1, '#8a8e94');                   // 虎鉗
      R_(X + 9, Y + 4, 5, 1, '#a8acb0'); R_(X + 9, Y + 5, 1, 1, '#a8acb0');               // 扳手
      R_(X + 2, Y + 9, 12, 1, 'rgba(0,0,0,.3)');
    } else if (k === FURN.SHELF || k === FURN.BOOKCASE) {                     // 貨架／書櫃：比較高，頂板＋一層一層的隔板
      const wood = k === FURN.BOOKCASE, cols = wood ? ['#a8443a', '#4a6a9a', '#c9a040', '#5a8a5a', '#8a6a9a'] : ['#c9a040', '#a8443a', '#4a8fe0', '#5a9a6a', '#d8d0c0'];
      sh(Y + 14); box(0, 3, 11, wood ? '#7a5a3a' : '#6a7078', wood ? '#3e2c1a' : '#2c3036');
      for (const ry of [4, 9]) {
        for (let i = 0; i < (wood ? 7 : 4); i++) { const w = wood ? 2 : 3; R_(X + 1 + i * (wood ? 2 : 4), Y + ry, w, 4, cols[(i * 3 + x * 7 + y + ry) % 5]); }   // 商品／書
        R_(X, Y + ry + 4, TILE, 1, wood ? '#5a4228' : '#4a5058');                    // 隔板
      }
    } else if (k === FURN.REGISTER || k === FURN.SINK) {               // 收銀台／流理台：檯面＋正面的櫃門、抽屜
      const kit = k === FURN.SINK;
      sh(Y + 14); box(2, 5, 7, kit ? '#bcbcb8' : '#7a7e86', kit ? '#8a8a86' : '#4a4e56');
      R_(X + 4, Y + 8, 1, 6, 'rgba(0,0,0,.3)'); R_(X + 11, Y + 8, 1, 6, 'rgba(0,0,0,.3)'); R_(X + 6, Y + 10, 3, 1, '#c8c8c8');   // 櫃門縫、把手
      if (kit) { if (Le) { R_(X + 3, Y + 3, 10, 3, '#5a7a8a'); R_(X + 4, Y + 3, 3, 1, '#8ab0c0'); } else { R_(X + 3, Y + 3, 4, 3, '#2a2a2a'); R_(X + 9, Y + 3, 4, 3, '#2a2a2a'); } }   // 水槽／瓦斯爐
      else if (Le) { R_(X + 3, Y - 2, 8, 5, '#22262b'); R_(X + 4, Y - 1, 6, 2, '#5ac8a0'); R_(X + 3, Y + 3, 8, 2, '#3a3e44'); }   // 收銀機（凸出檯面）
    } else if (k === FURN.DESK || k === FURN.LONG_TABLE || k === FURN.ROUND_TABLE) {  // 辦公桌、會議長桌、小桌子：桌面＋前緣＋桌腳
      const tc = k === FURN.LONG_TABLE ? '#5a4430' : '#8a6a46', fc = k === FURN.LONG_TABLE ? '#3a2a1a' : '#5e4630';
      if (k === FURN.ROUND_TABLE) {                              // 小圓桌
        R_(X + 4, Y + 13, 9, 2, 'rgba(0,0,0,.3)'); R_(X + 7, Y + 8, 2, 6, '#3a2a1a');
        R_(X + 2, Y + 3, 12, 6, '#2a1c10'); R_(X + 3, Y + 3, 10, 4, tc); R_(X + 3, Y + 7, 10, 1, fc); R_(X + 9, Y + 4, 2, 2, '#e8e4d8');
      } else {
        const bottomRow = k !== FURN.LONG_TABLE || !same(0, 1);
        sh(Y + 14); R_(X, Y + 2, TILE, bottomRow ? 8 : 14, tc); R_(X, Y + 2, TILE, 1, shade(tc, .2));
        if (bottomRow) { R_(X, Y + 10, TILE, 2, fc); if (Le) R_(X + 1, Y + 12, 2, 3, '#2a1c10'); if (Re) R_(X + 13, Y + 12, 2, 3, '#2a1c10'); }
        if (Le) R_(X, Y + 2, 1, bottomRow ? 10 : 14, '#1e140c'); if (Re) R_(X + 15, Y + 2, 1, bottomRow ? 10 : 14, '#1e140c');
        if (k === FURN.DESK) {
          if (Le) { R_(X + 5, Y + 6, 2, 2, '#2a2a2e'); R_(X + 3, Y - 1, 8, 7, '#1e2228'); R_(X + 4, Y, 6, 5, '#4a7aa8'); R_(X + 4, Y, 2, 1, '#8ab8e0'); }   // 螢幕（立在桌上）
          else { R_(X + 2, Y + 4, 6, 4, '#e8e4d8'); R_(X + 3, Y + 5, 4, 1, '#9a968a'); R_(X + 10, Y + 4, 2, 3, '#d8d0c0'); }                             // 文件、杯子
        }
        if (k === FURN.LONG_TABLE) { if (!same(0, -1)) for (const cx of [3, 10]) R_(X + cx, Y - 1, 3, 3, '#2a2a30'); if (!same(0, 1)) for (const cx of [3, 10]) R_(X + cx, Y + 14, 3, 2, '#2a2a30'); }   // 椅子
      }
    } else if (k === FURN.BED) {                          // 床：床架＋有厚度的床墊；左邊是比較高的枕頭
      // 第 170 項：拿掉外面那一圈深色床架（第 168 項的黑色描邊就是外框，不然看起來有 2 像素粗）
      sh(Y + 14);
      R_(X, Y + 1, TILE, 9, Le ? '#e8e2d4' : '#4a6a9a');                                                   // 床墊頂面（左格是床單、右格是被子）
      R_(X, Y + 10, TILE, 4, Le ? '#b8b2a4' : '#3a5480');                                                  // 床墊的厚度（正面）
      if (Le) { R_(X + 3, Y + 2, 9, 6, '#f8f4ec'); R_(X + 3, Y + 7, 9, 1, '#c8c2b4'); }                    // 枕頭
      else R_(X, Y + 2, TILE, 1, '#5a7aaa');
    } else if (k === FURN.SOFA) {                         // 沙發：高的靠背＋坐墊（有厚度）＋兩邊扶手
      sh(Y + 14); R_(X, Y + 1, TILE, 6, '#4a2e3c'); R_(X, Y + 1, TILE, 1, '#6e4a5c');                       // 靠背
      R_(X, Y + 7, TILE, 4, '#7a5468'); R_(X, Y + 7, TILE, 1, '#8e6a7c'); R_(X, Y + 11, TILE, 3, '#5a3a4a');   // 坐墊頂面＋正面
      if (!Le && !Re) R_(X + 8, Y + 7, 1, 4, '#5a3a4a');
      if (Le) R_(X, Y + 3, 3, 11, '#3e2632'); if (Re) R_(X + 13, Y + 3, 3, 11, '#3e2632');                  // 扶手
    } else if (k === FURN.BATHTUB) {                         // 浴缸：有厚度的白色邊緣，裡面的水比較低
      sh(Y + 14); R_(X, Y + 1, TILE, 13, '#e8ecee'); R_(X, Y + 11, TILE, 3, '#c0c4c6');
      R_(X + (Le ? 2 : 0), Y + 3, TILE - (Le ? 2 : 0) - (Re ? 2 : 0), 7, '#5a88a2'); R_(X + (Le ? 2 : 0), Y + 3, TILE - (Le ? 2 : 0) - (Re ? 2 : 0), 2, '#3e6a84');   // 水（上面有池壁的影子）
      R_(X + 5, Y + 7, 3, 1, '#9ac8e0'); if (Le) R_(X + 2, Y + 5, 1, 2, '#a8acae');
    } else if (k === FURN.BENCH) {                          // 長椅（第 144 項）：比較高的椅背＋木條坐面＋鐵扶手、椅腳＋影子；有的木條斷了
      const broken = (x * 7 + y * 3) % 5 === 0;
      R_(X, Y + 13, TILE, 2, 'rgba(0,0,0,.32)');
      R_(X, Y + 1, TILE, 5, '#4a3218'); for (const ry of [1, 3]) R_(X, Y + ry, TILE, 1, '#9a7040');      // 椅背（兩條木條）
      R_(X, Y + 7, TILE, 4, '#6b4a2a'); for (const ry of [7, 9]) R_(X, Y + ry, TILE, 1, '#a07848');      // 坐面
      if (broken && Le) R_(X + 5, Y + 9, 4, 1, '#3a2614');
      R_(X, Y + 11, TILE, 1, '#3a2614');                                                                   // 坐面的前緣
      if (Le) { R_(X, Y + 1, 2, 13, '#2e2e32'); R_(X, Y + 1, 2, 1, '#6a6a70'); } if (Re) { R_(X + 14, Y + 1, 2, 13, '#2e2e32'); R_(X + 14, Y + 1, 2, 1, '#6a6a70'); }   // 鐵扶手、椅腳
    } else if (k === FURN.SLIDE) {                          // 溜滑梯（2x2）：左邊是梯子＋平台，右邊是斜斜的滑道
      const left = !same(-1, 0), top = !same(0, -1);
      if (!same(0, 1)) R_(X, Y + 14, TILE, 2, 'rgba(0,0,0,.3)');
      if (left) { R_(X + 3, Y + 1, 2, 14, '#5a5e66'); R_(X + 11, Y + 1, 2, 14, '#5a5e66'); for (let r = 3; r < 15; r += 3) R_(X + 3, Y + r, 10, 1, '#8a8e96'); if (top) { R_(X + 1, Y, 14, 4, '#c03a30'); R_(X + 1, Y, 14, 1, '#e05a4a'); } }
      else { R_(X + 1, Y + (top ? 2 : 0), 12, top ? 14 : 14, '#e0b040'); R_(X + 1, Y + (top ? 2 : 0), 2, 14, '#f0d070'); R_(X + 11, Y + (top ? 2 : 0), 2, 14, '#a8801e'); }
    } else if (k === FURN.GAS_PUMP) {                          // 加油機：高的機身（頂面＋正面）、螢幕、油槍
      R_(X + 2, Y + 14, 12, 2, 'rgba(0,0,0,.35)');
      R_(X + 3, Y, 10, 3, '#e0584a'); R_(X + 3, Y + 3, 10, 11, '#a82e24'); R_(X + 3, Y + 3, 10, 1, '#7a1e16');
      R_(X + 5, Y + 5, 6, 3, '#1e2228'); R_(X + 6, Y + 6, 4, 1, '#5ac8a0'); R_(X + 12, Y + 6, 2, 7, '#222'); R_(X + 5, Y + 10, 6, 2, '#5a1810');
    } else if (k === FURN.FOUNTAIN) {                         // 圓形噴水池（3×3，第 144 項）：只在中間那格畫整個池子（其他 8 格不畫，不會互相蓋掉）
      if (!(same(-1, 0) && same(1, 0) && same(0, -1) && same(0, 1))) return;
      const cx = X + 8, cy = Y + 8, E = (rx, ry, oy, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy + oy, rx, ry, 0, 0, 7); g.fill(); };
      E(24, 17, 6, 'rgba(0,0,0,.3)');                                                  // 影子
      E(23, 18, 3, '#5a5a56');                                                         // 池邊的正面（厚度）
      E(23, 17, 0, '#a8a8a2'); E(22, 16, -1, '#c4c4be');                                // 池邊頂面（亮）
      E(18, 12, 1, '#2e5a7a');                                                         // 水（比池邊低）
      E(17, 11, 0, '#3a7ab0'); E(12, 7, -2, '#4a8ac0');
      g.strokeStyle = 'rgba(200,235,255,.35)'; g.lineWidth = 1;                         // 波紋
      for (const r of [6, 10, 14]) { g.beginPath(); g.ellipse(cx, cy, r, r * .65, 0, 0, 7); g.stroke(); }
      E(5, 3.5, 3, '#6a6a66'); E(5, 3.5, 1, '#b8b8b2');                                // 中間柱子的底座
      R_(cx - 2, cy - 9, 4, 10, '#a8a8a2'); R_(cx - 2, cy - 9, 1, 10, '#d0d0ca');         // 柱子
      E(6, 2.5, -10, '#8a8a86'); E(5, 2, -11, '#5a9ad0');                              // 柱頂的小水盆
      px(cx + 6, cy + 4, '#e8f8ff'); px(cx - 9, cy - 2, '#e8f8ff');                    // 反光
    } else if (k === FURN.POND) {                         // 池塘：深淺兩種藍綠色、岸邊有泥土和草、浮著幾片葉子（不能走、不擋視線、不擋子彈）
      const pond = (dx, dy) => M.furn[(y + dy) * M.w + x + dx] === FURN.POND && M.t[(y + dy) * M.w + x + dx] === T_FURN;
      R_(X, Y, TILE, TILE, '#2a5a5a');
      if (!pond(0, -1)) { R_(X, Y, TILE, 3, '#5a4a30'); R_(X, Y + 3, TILE, 2, '#1e4444'); }   // 北岸：泥土＋岸邊的陰影
      if (!pond(0, 1)) R_(X, Y + 13, TILE, 3, '#6a5a3a');
      if (!pond(-1, 0)) R_(X, Y, 3, TILE, '#5a4a30'); if (!pond(1, 0)) R_(X + 13, Y, 3, TILE, '#5a4a30');
      R_(X + 4 + rnd(6), Y + 6 + rnd(5), 4, 1, '#4a8a8a');                              // 水面的淡淡反光
      if (Math.random() < .35) { R_(X + 3 + rnd(9), Y + 4 + rnd(8), 2, 2, '#5a8a3a'); }  // 浮葉
      if (!pond(0, -1)) for (let k2 = 0; k2 < 4; k2++) px(X + rnd(16), Y + 1, '#3e6a2e');   // 岸邊的小草
    } else if (k === FURN.FOUNTAIN_OLD) {                          // 噴水池（舊的 2x2，第 144 項之後公園改用 3×3 的圓形噴水池）
      R_(X, Y, TILE, TILE, '#8a8a86');
      R_(X + (same(-1, 0) ? 0 : 3), Y + (same(0, -1) ? 0 : 3), 13, 13, '#3a7ab0');
      if (same(-1, 0) && same(0, -1)) { R_(X, Y, 3, 3, '#b8b8b4'); }
      px(X + 6, Y + 6, '#8ac8f0');
    } else if (k === FURN.PLANTER) {                         // 停車場的花圃：水泥邊框、泥土、灌木和小花
      R_(X, Y + 2, TILE, 13, '#7a7a74'); R_(X, Y + 2, TILE, 1, '#9a9a94'); R_(X, Y + 14, TILE, 1, '#4a4a46');
      R_(X + (same(-1, 0) ? 0 : 2), Y + 4, TILE - (same(-1, 0) ? 0 : 2) - (same(1, 0) ? 0 : 2), 9, '#4a3a28');
      R_(X + 3, Y + 4, 10, 8, '#2e5a32'); R_(X + 4, Y + 5, 5, 3, '#4a7e44');
      px(X + 11, Y + 6, '#f0d050'); px(X + 4, Y + 10, '#f2efe6'); px(X + 9, Y + 9, '#c8a0e8');
    } else if (k === FURN.PAY_MACHINE) {                         // 繳費機：灰色機身、小螢幕、投幣口
      R_(X + 3, Y + 13, 10, 2, 'rgba(0,0,0,.35)');
      R_(X + 4, Y + 1, 8, 13, '#2a2c30'); R_(X + 5, Y + 2, 6, 11, '#6a7078'); R_(X + 5, Y + 2, 6, 1, '#8a9098');
      R_(X + 6, Y + 4, 4, 3, '#5ac8a0'); R_(X + 7, Y + 9, 2, 1, '#1a1a1a'); R_(X + 6, Y + 11, 4, 1, '#e0c050');
    } else if (k === FURN.BARRICADE || k === FURN.JERSEY) {             // 拒馬、水泥護欄：跟著封鎖線的方向畫（橫的、直的、L 形轉角都接得起來；第 124 項）
      const isB = (dx, dy) => { const j = (y + dy) * M.w + x + dx; return M.t[j] === T_FURN && (M.furn[j] === FURN.BARRICADE || M.furn[j] === FURN.JERSEY); };
      let L = isB(-1, 0), Rt = isB(1, 0), U = isB(0, -1), D = isB(0, 1);
      if (!L && !Rt && !U && !D) { U = D = true; }                                    // 單獨一格：畫成直的
      if ((L || Rt) && !U && !D) { L = Rt = true; } else if ((U || D) && !L && !Rt) { U = D = true; }   // 直線就兩頭都畫滿
      if (k === FURN.JERSEY) {
        // 第 174 項：紐澤西護欄（下寬上窄的水泥塊，紅白斜條紋）——橫放：窄窄的頂面＋朝南的正面；直放：長條頂面＋左右斜側面，最南端看得到梯形的斷面
        const red = '#b8382a', wht = '#d8d8d0', stripe = (gx, gy) => ((gx + gy) & 7) < 4;   // 斜條紋（世界座標）
        const hb = (x0, w) => {                                              // 橫的一段（x0 起、寬 w）
          R_(x0, Y + 13, w, 3, 'rgba(0,0,0,.3)');                                           // 影子
          R_(x0, Y + 3, w, 3, '#e4e4dc'); R_(x0, Y + 3, w, 1, '#f4f4ec');                    // 頂面（窄、亮）
          for (let r = 0; r < 7; r++) for (let k2 = 0; k2 < w; k2++) {                       // 朝南的正面（斜條紋，越下面越暗）
            const gx = x0 + k2, c = stripe(gx, Y + 6 + r) ? red : wht;
            R_(gx, Y + 6 + r, 1, 1, r >= 5 ? shade(c, -.25) : c);
          }
          R_(x0, Y + 6, w, 1, 'rgba(0,0,0,.18)'); R_(x0, Y + 13, w, 1, '#5a5a56');          // 頂面和正面的交界、接地線
        };
        const vb = (y0, y1) => {                                             // 直的一段（y0～y1）
          R_(X + 13, y0 + 2, 2, y1 - y0, 'rgba(0,0,0,.25)');                                // 影子（右邊）
          for (let yy = y0; yy < y1; yy++) {
            R_(X + 3, yy, 2, 1, stripe(X + 3, yy) ? shade(red, .1) : '#e8e8e0');             // 左邊的斜側面（受光、比較亮）
            R_(X + 5, yy, 6, 1, '#e4e4dc');                                                  // 頂面
            R_(X + 11, yy, 2, 1, stripe(X + 11, yy) ? shade(red, -.3) : '#9a9a92');          // 右邊的斜側面（比較暗）
          }
          R_(X + 5, y0, 1, y1 - y0, '#f4f4ec');                                              // 頂面左邊的亮線
        };
        const vEnd = () => {                                                 // 一整排最南端的斷面：下寬上窄的梯形
          for (let r = 0; r < 6; r++) { const half = 3 + Math.round(r * .5); R_(X + 8 - half, Y + 9 + r, half * 2, 1, r === 0 ? '#c8c8c0' : '#a8a8a0'); }
          R_(X + 2, Y + 15, 12, 1, '#5a5a56'); R_(X + 5, Y + 9, 6, 1, '#f0f0e8');
        };
        if ((U || D) && !(L || Rt)) {                                        // 直放
          vb(U ? Y : Y + 3, D ? Y + TILE : Y + 9);
          if (!U) { R_(X + 5, Y + 3, 6, 1, '#f4f4ec'); }                     // 最北端：頂面的端頭
          if (!D) vEnd();                                                    // 最南端：斷面
          if (U && y % 2 === 0) R_(X + 3, Y, 10, 1, 'rgba(60,60,56,.6)');    // 一節一節之間的細縫
        } else if ((L || Rt) && !(U || D)) {                                 // 橫放
          hb(X, TILE);
          if (L && x % 2 === 0) R_(X, Y + 3, 1, 10, 'rgba(60,60,56,.6)');    // 一節一節之間的細縫
          if (!L) R_(X, Y + 4, 2, 9, '#9a9a92');                              // 一整排的兩端：看得到一點點側面（比較暗）
          if (!Rt) R_(X + 14, Y + 4, 2, 9, '#8a8a84');
        } else {                                                             // L 形轉角：一塊方形的端頭，兩邊接起來
          if (U) vb(Y, Y + 4);
          if (L) hb(X, 4); if (Rt) hb(X + 12, 4);
          R_(X + 3, Y + 3, 10, 5, '#e4e4dc'); R_(X + 3, Y + 3, 10, 1, '#f4f4ec');           // 頂面
          for (let r = 0; r < 6; r++) for (let k2 = 0; k2 < 10; k2++) R_(X + 3 + k2, Y + 8 + r, 1, 1, stripe(X + 3 + k2, Y + 8 + r) ? red : wht);   // 正面
          if (D) vb(Y + 14, Y + TILE);
          R_(X + 3, Y + 14, 10, 1, '#5a5a56');
        }
      } else {                                    // 拒馬：木頭 X 形架子＋橫木＋灰色鐵絲網（擋路，不擋視線、不擋子彈）
        R_(X + 2, Y + 13, 12, 2, 'rgba(0,0,0,.35)');
        for (let k2 = 0; k2 < 12; k2++) {
          R_(X + 2 + k2, Y + 2 + k2, 2, 2, '#6a4a2a'); R_(X + 13 - k2, Y + 2 + k2, 2, 2, '#6a4a2a');
          if (k2 % 3 === 0) { R_(X + 2 + k2, Y + 2 + k2, 1, 1, '#8a6238'); R_(X + 13 - k2, Y + 2 + k2, 1, 1, '#8a6238'); }
        }
        if (L) R_(X, Y + 7, 9, 2, '#4a3a28'); if (Rt) R_(X + 7, Y + 7, 9, 2, '#4a3a28');   // 橫木（朝相連的方向）
        if (U) R_(X + 7, Y, 2, 9, '#4a3a28'); if (D) R_(X + 7, Y + 7, 2, 9, '#4a3a28');
        if (L || Rt) { for (let k2 = 0; k2 < TILE; k2 += 2) px(X + k2, Y + 5 + (k2 % 4 ? 0 : 1), '#a8acb0'); for (let k2 = 1; k2 < TILE; k2 += 2) px(X + k2, Y + 10 + (k2 % 4 === 1 ? 0 : 1), '#a8acb0'); }   // 鐵絲網（鋸齒）
        if (U || D) { for (let k2 = 0; k2 < TILE; k2 += 2) px(X + 5 + (k2 % 4 ? 0 : 1), Y + k2, '#a8acb0'); for (let k2 = 1; k2 < TILE; k2 += 2) px(X + 10 + (k2 % 4 === 1 ? 0 : 1), Y + k2, '#a8acb0'); }
        if ((x * 7 + y * 3) % 5 === 0) {                                                // 偶爾掛著破布（第 206 項：從方塊改成搭在架子上、下緣破成一條一條往下垂）
          const hsh = (x * 13 + y * 29) % 3, ox = X + 8, oy = Y + 6;
          const [hi, base, sh, dirt] = [['#cfc8b0', '#aaa28a', '#7e7662', '#5e5444'],   // 髒掉的白布
                                        ['#9aa6ae', '#76838c', '#56626a', '#3e464c'],   // 褪色的藍布
                                        ['#a8a47c', '#86825c', '#625f42', '#4a4630']][hsh];   // 褪色的軍綠布
          R_(ox - 1, oy, 6, 2, base); R_(ox - 1, oy, 6, 1, hi);                             // 搭在橫木上的那一折（比下面寬一點）
          const len = [[7, 5, 8, 6, 4], [5, 8, 6, 7, 3], [6, 4, 7, 8, 5]][hsh];            // 每一條垂下來的長度（下緣參差不齊）
          for (let c = 0; c < 5; c++) R_(ox + c, oy + 2, 1, len[c] - 1, c === 4 ? sh : base);   // 右邊那一條在陰影裡
          R_(ox + 2, oy + 2, 1, 3, sh);                                                     // 中間一道摺痕
          R_(ox, oy + 2, 1, 2, hi);                                                         // 左邊受光
          px(ox + 1, oy + 4, dirt); px(ox + 3, oy + 3 + hsh, dirt);                         // 髒污
          px(ox + (hsh === 1 ? 1 : 3), oy + len[hsh === 1 ? 1 : 3], sh);                    // 破掉的線頭
        }
      }
      // 第 173 項：紅白警示帶——越靠近缺口綁得越多（0～4 條）；直的線往左右飄、橫的線往下垂
      const lv = M.tapeLv ? M.tapeLv[y * M.w + x] : 0, horizL = (L || Rt) && !(U || D);
      for (let t = 0; t < [0, 1, 2, 4][lv]; t++) {
        const o = (t * 5 + x * 3 + y * 7) % 12 + 2;                                     // 綁的位置（每格不一樣）
        for (let s = 0; s < 6; s++) {
          const c = (s >> 1) % 2 ? '#f0f0ec' : '#d8342a', wob = (s + t) % 3 === 0 ? 1 : 0;
          if (horizL) R_(X + o + wob, Y + 4 + s, 1, 1, c);                              // 往下垂
          else R_(X + (t % 2 ? 9 + s : 6 - s), Y + o + wob, 1, 1, c);                    // 往左右飄
        }
      }
      // 第 173 項：噴漆箭頭（指向最近的缺口）——水泥護欄直接噴在上面；拒馬綁一塊夾板再噴
      const ad = M.arrowDir ? M.arrowDir[y * M.w + x] : 0;
      if (ad) {
        const cx = X + 8, cy = Y + 8, ink = k === FURN.JERSEY ? 'rgba(24,24,26,.9)' : '#c8281e';   // 水泥上用黑色噴漆（白色在淺色水泥上看不清楚）
        if (k === FURN.BARRICADE) { R_(X + 4, Y + 4, 9, 9, '#3a2a18'); R_(X + 5, Y + 5, 7, 7, '#b0905e'); R_(X + 5, Y + 5, 7, 1, '#c8a878'); }   // 夾板
        const A = (dx, dy) => px(cx + dx, cy + dy, ink);
        // 箭頭：一根桿子（5 像素）＋尖端（往外 1 格）＋兩邊斜斜的箭頭翅膀
        const sgn = ad === 1 || ad === 3 ? -1 : 1, vert = ad <= 2;
        const B = (u, v) => vert ? A(v, u * sgn) : A(u * sgn, v);                     // u：沿著箭頭方向、v：橫向
        for (let u = -2; u <= 3; u++) B(u, 0);
        B(2, -1); B(2, 1); B(1, -2); B(1, 2);
      }
    } else if (k === FURN.LUMBER) {                         // 建材堆：疊起來的木板
      R_(X, Y + 13, TILE, 2, 'rgba(0,0,0,.35)');
      R_(X, Y + 4, TILE, 9, '#8a6a40'); R_(X, Y + 6, TILE, 1, '#6a4e2c'); R_(X, Y + 9, TILE, 1, '#6a4e2c');
      if (!same(-1, 0)) R_(X, Y + 4, 2, 9, '#b08a58');
      if (!same(1, 0)) R_(X + 14, Y + 4, 2, 9, '#b08a58');
    }
  }
  // 分三層畫：① 地面、地板 → ② 馬路標線、停車格 → ③ 家具、牆、樹、車、路燈（物件壓在標線上面）
  for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {   // ① 地面
    const i = y * M.w + x, v = M.t[i], X = x * TILE, Y = y * TILE;
    if (v === T_FLOOR || v === T_STAIR || (v === T_FURN && M.fst[i] !== 255)) floorTile(X, Y, M.fst[i]);
    else if (v !== T_WALL) groundTile(X, Y, M.zone[i]);
    else if (isRing(M, x, y) || isForestWall(M, i)) groundTile(X, Y, edgeExit(M, x, y) ? 0 : 2);   // 第 208 項：外圍那圈底下是草地（馬路出口是柏油）；第 220 項：小鎮外面的密林也是
  }
  naturalGround(g, M, town, GROUND);                // ①-b 自然地面：深淺斑塊、交界不規則過渡；順便決定雜草、小花、落葉放哪裡
  for (const tk of M.tracks || []) {                // 停在草地、院子上的車：後面一段被壓過的車痕（第 142 項）
    const X0 = tk.dir > 0 ? tk.x * TILE - 22 : (tk.x + 2) * TILE, Y0 = tk.y * TILE;
    for (const ty of [Y0 + 3, Y0 + 11]) for (let k = 0; k < 22; k++) if (Math.random() < .8) { g.fillStyle = 'rgba(40,32,20,.35)'; g.fillRect(X0 + k, ty + (k % 7 === 0 ? 1 : 0), 1, 2); }
  }
  if (town) {                                       // ② 馬路標線：中間的黃色虛線、路口前的斑馬線
    const road = (x, y) => x >= 0 && y >= 0 && x < M.w && y < M.h && M.zone[y * M.w + x] === 0;
    const vRoad = isRoadCol, hRoad = isRoadRow, PX = ROAD_PX, PY = ROAD_PY;   // 馬路 3 格寬（第 147 項）
    // 路口（3×3，左上角 jx, jy）接了幾條路：只有直角轉彎（2 條、L 形）時不畫斑馬線（第 133 項）
    const jDeg = (jx, jy) => (road(jx, jy - 1) ? 1 : 0) + (road(jx, jy + RW) ? 1 : 0) + (road(jx - 1, jy) ? 1 : 0) + (road(jx + RW, jy) ? 1 : 0);
    const spill = [];                                // 大停車場外面的停車場地面（第 152 項）
    for (let y = 2; y < M.h - 2; y++) for (let x = 2; x < M.w - 2; x++) {
      const i = y * M.w + x, X = x * TILE, Y = y * TILE;
      if (M.zone[i] === 5) {                         // 停車場：白色的停車格線（每格 2x1）；大停車場另外畫（下面的 drawParkingLot）
        if ((M.parkLots || []).some(l => x > l.lx && x <= l.lx + 10 && y > l.ly && y <= l.ly + 8)) continue;
        // 第 152 項：大停車場外面多出來的停車場地面＝和停車場一樣的深色柏油（不畫方格），停車格之後一整塊一起判斷
        R_(X, Y, TILE, TILE, '#2b2b2e');
        for (let k = 0; k < 6; k++) R_(X + rnd(TILE), Y + rnd(TILE), 1, 1, Math.random() < .5 ? '#323236' : '#262628');
        if (Math.random() < .12) { g.fillStyle = 'rgba(10,10,14,.35)'; g.beginPath(); g.ellipse(X + 4 + rnd(8), Y + 4 + rnd(8), 2 + rnd(3), 1 + rnd(2), 0, 0, 7); g.fill(); }   // 油漬
        spill.push([x, y]);
        continue;
      }
      if (M.zone[i] !== 0 || (M.t[i] !== T_G && M.t[i] !== T_CAR)) continue;
      if (M.organic) continue;                       // 第 182 項：新路網沒有方格 → 黃線、斑馬線第二批再跟著新路重做
      const v = vRoad(x), h = hRoad(y);
      if (v && !h) {
        // 黃色虛線：路口前 2 格（斑馬線那格＋旁邊一格）不畫，不會和斑馬線疊在一起
        // 黃色虛線：畫在中間那一格的正中央（第 147 項）；路口前 2 格不畫，不會和斑馬線疊在一起
        const ry = (y - 2) % PY;
        if ((x - 2) % PX === 13 && y % 2 === 0 && ry >= 2 && ry <= 7) R_(X + 7, Y + 3, 2, 9, '#c9a040');
        // 斑馬線：只在旁邊真的有橫向馬路接過來的路口畫（橫跨整條 3 格寬的路）
        const r = (y - 2) % PY, jy = r === 9 ? y + 1 : y - RW, x0 = x - ((x - 2) % PX - 12);
        if ((r === 9 || r === 0) && (road(x0 - 1, jy) || road(x0 + RW, jy)) && jDeg(x0, jy) >= 3) for (let k = 1; k < 16; k += 5) R_(X + k, Y + 2, 3, 12, '#c8c8c0');
      } else if (h && !v) {
        const rx = (x - 2) % PX;
        if ((y - 2) % PY === 11 && x % 2 === 0 && rx >= 2 && rx <= 9) R_(X + 3, Y + 7, 9, 2, '#c9a040');
        const r = (x - 2) % PX, jx = r === 11 ? x + 1 : x - RW, y0 = y - ((y - 2) % PY - 10);
        if ((r === 11 || r === 0) && (road(jx, y0 - 1) || road(jx, y0 + RW)) && jDeg(jx, y0) >= 3) for (let k = 1; k < 16; k += 5) R_(X + 2, Y + k, 12, 3, '#c8c8c0');
      }
    }
    // 第 152 項：多出來的停車場地面，一塊一塊看形狀——夠長的長條才畫停車格（和大停車場一樣的白線＋輪擋），小塊的就是一片空柏油
    const isSp = new Set(spill.map(([x, y]) => x + ',' + y)), seenSp = new Set();
    const wline = (x, y, w, h) => { for (let k = 0; k < Math.max(w, h); k++) { if (Math.random() < .08) continue; g.fillStyle = Math.random() < .25 ? 'rgba(216,216,208,.45)' : '#d4d4cc'; g.fillRect(w > h ? x + k : x, w > h ? y : y + k, w > h ? 1 : w, w > h ? h : 1); } };
    for (const [sx, sy] of spill) {
      if (seenSp.has(sx + ',' + sy)) continue;
      const q = [[sx, sy]], comp = []; seenSp.add(sx + ',' + sy);
      while (q.length) { const [x, y] = q.pop(); comp.push([x, y]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (isSp.has(k) && !seenSp.has(k)) { seenSp.add(k); q.push([x + dx, y + dy]); } } }
      const x0 = Math.min(...comp.map(c => c[0])), x1 = Math.max(...comp.map(c => c[0])), y0 = Math.min(...comp.map(c => c[1])), y1 = Math.max(...comp.map(c => c[1]));
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (comp.length !== w * h) continue;                                   // 不是完整的長方形：不畫格子
      if (w >= 6 && h >= 3) {                                                // 橫的長條：一排直的停車格（1 格寬、2 格長，車頭朝下）
        for (let x = x0; x <= x1; x++) { wline(x * TILE, y0 * TILE, 1, 2 * TILE); R_(x * TILE + 4, y0 * TILE + 3, TILE - 8, 2, '#8a8a86'); }
        wline((x1 + 1) * TILE - 1, y0 * TILE, 1, 2 * TILE); wline(x0 * TILE, y0 * TILE, w * TILE, 1);
      } else if (h >= 6 && w >= 3) {                                         // 直的長條：一排橫的停車格（2 格長、1 格寬）
        for (let y = y0; y <= y1; y++) { wline(x0 * TILE, y * TILE, 2 * TILE, 1); R_(x0 * TILE + 3, y * TILE + 4, 2, TILE - 8, '#8a8a86'); }
        wline(x0 * TILE, (y1 + 1) * TILE - 1, 2 * TILE, 1); wline(x0 * TILE, y0 * TILE, 1, h * TILE);
      }
    }
  }
  if (town && M.organic) { roundRoadTiles(g, M, GROUND); organicRoadMarks(g, M); }   // 第 182 項第二批：新路網的圓角、黃線、斑馬線
  if (town && !M.organic) roundCorners(g, M, GROUND);          // 第 179 項：只有兩條路的直角轉角，外側畫成圓弧、內側人行道修圓角、黃線跟著轉彎
  for (const l of M.parkLots || []) drawParkingLot(g, M, l);   // ②-a 大停車場：新柏油、停車格、輪擋、箭頭、身障車位（第 123 項）
  if (town) roadWear(g, M, GROUND);                 // ②-b 路面破損：裂痕、坑洞、缺角的石板、長草（標線也跟著裂）
  if (town) concreteWear(g, M);                     // ②-c 倉庫貨場、倉庫裡的水泥地：接縫、龜裂、補丁、油漬、雜草（第 160 項）
  if (town) tireTracks(g, M);                       // ②-d 輪胎痕：封鎖線缺口、馬路、路口轉彎、倉庫大門（第 170 項）
  // 每一格牆屬於哪種材質（第 146 項）：民房＝磚、小木屋＝木板、其他＝水泥；辦公室裡面的隔間（不是外牆）＝淺色隔間板
  const wallMat = new Uint8Array(M.w * M.h);
  for (const b of M.buildings || []) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
    const edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
    wallMat[y * M.w + x] = b.type === 'house' ? houseWallMat(b, edge) : b.type === 'cabin' ? 2 : b.type === 'office' && !edge ? 3 : b.type === 'warehouse' ? (edge ? 4 : 5) : 0;   // 4、5：倉庫的鐵皮牆（第 160 項）
  }
  // 第 168 項：會擋路的物件（家具、樹幹）畫在 blockL、可以穿過的（灌木、空地的小擺設）畫在 passL，最後各自描邊（黑色／深灰色）再貼回地圖
  const mainG = g, mkL = () => { const L = document.createElement('canvas'); L.width = c.width; L.height = c.height; return L; };
  const blockL = mkL(), passL = mkL(), bctx = blockL.getContext('2d', { willReadFrequently: true }), pctx = passL.getContext('2d', { willReadFrequently: true });
  const hedgeL = mkL(), hctx = hedgeL.getContext('2d', { willReadFrequently: true }), hedgeList = [];
  // 第 233 項：靠近森林 1～3 格的地面慢慢變暗（像樹蔭）：每格一個點的小圖，放大時平滑過渡，看不出一格一格
  if (M.land) {
    const fd = forestDist(M), sh = document.createElement('canvas'); sh.width = M.w; sh.height = M.h;
    const sg = sh.getContext('2d'), img = sg.createImageData(M.w, M.h), A = [.32, .24, .13, .05];
    for (let i = 0; i < M.w * M.h; i++) { const k = i * 4; img.data[k] = 8; img.data[k + 1] = 16; img.data[k + 2] = 10; img.data[k + 3] = (A[fd[i]] || 0) * 255; }
    sg.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(sh, 0, 0, M.w * TILE, M.h * TILE); g.restore();
  }   // 第 233 項：小鎮外的森林邊緣另外一層（描深綠色邊，不描黑邊）
  for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {   // ③ 物件
    const i = y * M.w + x, v = M.t[i], X = x * TILE, Y = y * TILE;
    if (v === T_G && DECO_FURN.has(M.furn[i])) { g = pctx; furnTile(X, Y, M.furn[i], x, y); g = mainG; continue; }   // 第 169 項：空地的小擺設（走得過去）
    if (v === T_WIN) {                                        // 一樓的窗戶：牆＋窗框＋淺藍色玻璃（兩格相連畫成一整片，第 145 項）
      const isW = (dx, dy) => M.t[(y + dy) * M.w + x + dx] === T_WIN;
      winTile(g, X, Y, wallMat[i], isW(-1, 0) || isW(1, 0) || !(isW(0, -1) || isW(0, 1)) && (M.t[i - 1] === T_WALL || M.t[i + 1] === T_WALL), isW(-1, 0), isW(1, 0), isW(0, -1), isW(0, 1));
    }
    if (v === T_STAIR && M.furn[i] === FURN.STAIR_TO_B1) {                              // 第 157 項：往地下室的樓梯（一樓這段往下走，越往北越暗）
      const bs = (M.basements || []).find(b => x >= b.up.well.c0 && x <= b.up.well.c0 + 4 && y >= b.up.well.r0 && y <= b.up.well.r0 + 3);
      drawStairTile(g, X, Y, FURN.STAIR_TO_B1, bs ? y - bs.up.well.r0 - 1 : 0); continue;
    }
    if (v === T_WALL && M.furn[i] === FURN.STAIR_B1_WALL) {                              // 第 167 項：往地下室那段（一樓走不到）＝粉刷的室內牆＋「B1 拘留區」指示牌（和一、二樓樓梯一樣）
      const bs = (M.basements || []).find(b => x >= b.up.well.c0 && x <= b.up.well.c0 + 4 && y >= b.up.well.r0 && y <= b.up.well.r0 + 3);
      if (bs) { drawStairWall(g, X, Y, y - bs.up.well.r0 - 1, x - bs.up.well.c0, bs.host, 0, { sign: 'B1' }); continue; }
    }
    if (v === T_FURN && M.furn[i] === FURN.STAIR_BOTTOM) drawStairTile(g, X, Y, FURN.STAIR_BOTTOM);   // 樓梯底部（舊的，現在改成牆）
    else if (v === T_FURN) { g = bctx; furnTile(X, Y, M.furn[i], x, y); g = mainG; }
    if (v === T_WALL && M.furn[i] === FURN.STAIR_WALL_2) {                             // 一樓看到的第二段樓梯：粉刷的室內牆
      const wb = (M.buildings || []).find(b => b.up && b.up.well && x >= b.up.well.c0 && x <= b.up.well.c0 + 4 && y >= b.up.well.r0 && y <= b.up.well.r0 + 3);
      if (wb) { drawStairWall(g, X, Y, y - wb.up.well.r0 - 1, x - wb.up.well.c0, wb); continue; }
    }
    if (v === T_STAIR) {                                                 // 往二樓的樓梯、平台
      const wb = (M.buildings || []).find(b => b.up && b.up.well && x >= b.up.well.c0 && x <= b.up.well.c0 + 4 && y >= b.up.well.r0 && y <= b.up.well.r0 + 3);
      drawStairTile(g, X, Y, M.furn[i] || 32, wb ? y - wb.up.well.r0 - 1 : 0);
    }
    if (v === T_WALL && (isRing(M, x, y) || isForestWall(M, i))) {   // 第 208 項：外圍那圈不再是水泥牆 → 茂密的灌木叢（馬路出口那幾格不畫，貨櫃擋著）；第 220 項：小鎮外面的密林也一樣
      if (!edgeExit(M, x, y)) hedgeList.push([X, Y, x, y]);   // 第 233 項：先記下來，最後分三層畫在森林那層
    } else if (v === T_WALL) {                     // 牆：材質跟著建築（民房磚牆、小木屋木板、其他水泥；第 146 項）
      wallTile(g, X, Y, wallMat[i], x + y);
    } else if (v === T_TREE) {                     // 大樹的樹幹（樹冠每一幀另外畫在角色上面）：粗樹幹＋樹根（擋路 → 黑色描邊）
      g = bctx;
      if (M.land && !M.land[i]) hedgeList.push([X, Y, x, y]);   // 第 223 項：小鎮外面森林裡的大樹，底下也長滿灌木（樹叢連成一片，不留空洞）
      R_(X + 4, Y + 14, 9, 2, 'rgba(0,0,0,.3)');
      R_(X + 5, Y, 6, 15, '#2a1c10'); R_(X + 6, Y, 4, 15, '#5a3c22'); R_(X + 6, Y, 1, 15, '#7a5430');
      R_(X + 3, Y + 12, 3, 3, '#4a3018'); R_(X + 10, Y + 13, 3, 2, '#4a3018');
      px(X + 8, Y + 5, '#3a2614'); px(X + 7, Y + 9, '#3a2614');
      g = mainG;
    } else if (v === T_BUSH) {                     // 灌木叢：一團圓圓的深綠色葉子（擋視線、不擋子彈；走得進去 → 深灰色描邊）
      g = pctx;
      R_(X + 1, Y + 12, 14, 3, 'rgba(0,0,0,.3)');
      R_(X + 1, Y + 3, 14, 11, '#14281a'); R_(X + 2, Y + 1, 12, 13, '#14281a');
      R_(X + 2, Y + 4, 12, 9, '#24482c'); R_(X + 3, Y + 2, 10, 11, '#24482c');
      R_(X + 3, Y + 3, 5, 4, '#33603a'); R_(X + 8, Y + 6, 4, 3, '#2e5634');
      for (let k = 0; k < 5; k++) px(X + 3 + rnd(10), Y + 3 + rnd(9), Math.random() < .5 ? '#46784a' : '#1c3a22');
      g = mainG;
    }
  }
  // 第 168 項：描邊（1 像素，沿著外形；半透明的影子、鐵網的網眼不算外形）→ 貼回地圖：先可以穿過的、再擋路的
  for (let ph = 0; ph < 3; ph++) for (const [X, Y, x, y] of hedgeList) hedgeTile(hctx, X, Y, x, y, M, ph);   // 第 233 項：森林邊緣分三層畫
  outlineLayer(passL, OUTLINE_PASS); outlineLayer(blockL, OUTLINE_BLOCK); outlineLayer(hedgeL, OUTLINE_HEDGE);
  g.drawImage(passL, 0, 0); g.drawImage(hedgeL, 0, 0); g.drawImage(blockL, 0, 0);   // 第 233 項：森林邊緣在樹幹底下
  // 第 203 項：走得過去的擺設（照明燈、警告牌、稻草人…）往上伸進北邊那一格時，如果北邊（含左右斜角）是拒馬、護欄等擋路的物件，
  //   擺設在前面（南邊），卻因為「擋路的那層」後畫而被蓋住頭 → 把擺設伸進北邊那一格的部分（只有那一段，影子不會重畫兩次）再貼一次
  const passFix = [];
  for (let y = 1; y < M.h; y++) for (let x = 1; x < M.w - 1; x++) {
    const i = y * M.w + x; if (M.t[i] !== T_G || !DECO_FURN.has(M.furn[i])) continue;
    if (![-1, 0, 1].some(dx => { const v = M.t[i - M.w + dx]; return v === T_FURN || v === T_TREE; })) continue;
    passFix.push([x * TILE - 1, (y - 1) * TILE, TILE + 2, TILE]);
  }
  for (const [rx, ry, rw, rh] of passFix) g.drawImage(passL, rx, ry, rw, rh, rx, ry, rw, rh);
  // 第 185 項的公園拱形名牌：第 199 項改成每一幀畫在角色上面（drawParkArches），這裡不畫
  // 大樹的樹冠在地上的影子（樹冠本身每一幀畫）
  for (const tr of M.trees || []) { g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(tr.x * TILE + 8, tr.y * TILE - 4, 24, 14, 0, 0, 7); g.fill(); }
  // 廢棄車：一台一台畫（2 格寬），前後留縫，並排停也看得出是好幾台；顏色有好幾種、褪色生鏽
  // 第 164 項：汽車、公車、貨車、貨櫃合在一起，照南北順序畫（越南邊越晚畫）→ 前面的車永遠蓋住後面的車
  for (const v of vehiclesSorted(M)) {
    if (!v.kind && (M.t[v.y * M.w + v.x] !== T_CAR || M.t[v.y * M.w + v.x + 1] !== T_CAR)) continue;   // 被移走了（例如被清出通道）
    const [sx, sy] = vehRect(v); g.drawImage(v.kind ? bigSprite(v) : carSprite(v), sx, sy);
  }
  // 第 163 項：比一格高的家具（鐵網、貨架、拒馬、護欄、門柱、堆高機…）各畫一張小圖存起來：角色站在它後面時，每一幀再蓋上去
  // 第 166 項：不再只挑幾種——每一格家具都各畫一張小圖（只要有畫東西就留下來）
  //   原因：除了往上凸出的家具，角色的圖比碰撞範圍寬，站在家具「旁邊」（同一排）時也會蓋到家具的邊；腳比家具底部還北邊時，家具要在前面
  //   第 168 項之後：小圖直接從「描好邊的擋路圖層」剪下來（含描邊、左右多 1 像素），每一幀蓋上去的樣子和地圖上一模一樣
  const SKIP = new Set([21, 22, 31, 32, 33, 34, 35, 36, 37]), OV = 12;   // 噴水池、池塘（只有中間那格畫整個）、樓梯：不用
  M.overFurn = [];
  for (let y = 1; y < M.h - 1; y++) for (let x = 1; x < M.w - 1; x++) {
    const i = y * M.w + x; if (M.t[i] !== T_FURN || SKIP.has(M.furn[i])) continue;
    const X = x * TILE, Y = y * TILE, cv = document.createElement('canvas'); cv.width = TILE + 2; cv.height = TILE + OV;
    const cg = cv.getContext('2d');
    cg.drawImage(blockL, X - 1, Y - OV, TILE + 2, TILE + OV, 0, 0, TILE + 2, TILE + OV);
    // 第 203 項：南邊擺設伸進來的那一段也一起放進小圖（角色站在拒馬後面、拒馬重畫時，照明燈的頭還是在最前面）
    for (const [rx, ry, rw, rh] of passFix) {
      const ax = Math.max(rx, X - 1), ay = Math.max(ry, Y - OV), bx = Math.min(rx + rw, X + TILE + 1), by = Math.min(ry + rh, Y + TILE);
      if (ax < bx && ay < by) cg.drawImage(passL, ax, ay, bx - ax, by - ay, ax - (X - 1), ay - (Y - OV), bx - ax, by - ay);
    }
    M.overFurn.push({ X, Y, cv, tx: x, ty: y });
  }
  // 第 212 項：走得過去、但比較高的擺設（工地照明燈、警告牌、稻草人、帳篷）也一樣：角色站在它後面時，每一幀再蓋上去（和路燈一樣）
  //   小圖從「描好邊的可以穿過圖層」剪下來；帳篷兩格都各剪一張（左右兩半）
  const TALL_DECO = new Set([FURN.WORK_LIGHT, FURN.WARNING_SIGN, FURN.SCARECROW, FURN.TENT]);
  for (let y = 1; y < M.h - 1; y++) for (let x = 1; x < M.w - 1; x++) {
    const i = y * M.w + x; if (M.t[i] !== T_G || !TALL_DECO.has(M.furn[i])) continue;
    const X = x * TILE, Y = y * TILE, cv = document.createElement('canvas'); cv.width = TILE + 2; cv.height = TILE + OV;
    cv.getContext('2d').drawImage(passL, X - 1, Y - OV, TILE + 2, TILE + OV, 0, 0, TILE + 2, TILE + OV);
    M.overFurn.push({ X, Y, cv, tx: x, ty: y, deco: true });
  }
  for (const b of M.buildings || []) if (b.up && b.up.well) drawRails(g, b.up.well);   // 樓梯間的扶手
  for (const b of M.basements || []) drawRails(g, b.up.well);                          // 往地下室的樓梯間也有扶手（第 157 項）
  if (M.hatch) drawHatch(g, M.hatch);   // 野外出生點的地下室出口
  // 第 220 項：小鎮外面的密林——離小鎮 3 格以上的地方，在灌木叢上面畫一層大樹的樹冠（畫在地圖底圖上，不用每一幀畫）
  //   3 格以內不畫：樹冠往上、往旁邊伸 2 格多，太近的話會蓋到小鎮裡面（角色走過去時前後順序會錯）
  if (M.land) {
    const W = M.w, H = M.h, fd = new Uint8Array(W * H).fill(255), q = [];
    for (let i = 0; i < W * H; i++) if (M.land[i] || (M.zone[i] <= 1 && M.t[i] !== T_WALL)) { fd[i] = 0; q.push(i); }   // 森林裡的路、人行道也算（樹冠不要蓋到路上；第 233 項加人行道）
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = i / W | 0; if (fd[i] >= 3) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || fd[j] !== 255) continue; fd[j] = fd[i] + 1; q.push(j); } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (fd[i] < 3 || !(isForestWall(M, i) || isRing(M, x, y)) || Math.random() > .42) continue;
      g.drawImage(canopyImg(rnd(CANOPY_COL.length)), x * TILE - 19 + rnd(5) - 2, y * TILE - 38 + rnd(5) - 2);
    }
  }
  if (town) {
    // 路燈
    for (const l of M.lamps) {
      // 路燈的位置（或燈柱往上伸進的那一格）被車子佔到 → 畫成被撞倒、躺在地上的路燈（不擋路）
      const tx = Math.floor(l.x / TILE), ty = Math.floor(l.y / TILE), carAt = (x, y) => M.t[y * M.w + x] === T_CAR;
      if (carAt(tx, ty) || carAt(tx, ty - 1)) {
        const dir = carAt(tx - 1, ty) || carAt(tx - 1, ty - 1) ? 1 : -1;          // 往沒有車的那邊倒
        R_(l.x + (dir > 0 ? 0 : -12), l.y + 3, 12, 2, '#3a3c40'); R_(l.x + (dir > 0 ? 0 : -12), l.y + 3, 12, 1, '#4e5056');   // 斜躺的燈柱
        R_(l.x + (dir > 0 ? 11 : -15), l.y + 1, 4, 5, '#55585e');                                                          // 摔歪的燈罩
        px(l.x + dir * 17, l.y + 4, '#ffe8a0'); px(l.x + dir * 18, l.y + 6, '#c8c0a0'); px(l.x + dir * 16, l.y + 7, '#ffe8a0');   // 碎玻璃
        R_(l.x - 2, l.y + 2, 4, 2, '#2a2a2a');                                                                              // 斷掉的底座
        continue;
      }
      drawLamp(g, l, true);                                                                 // 第 134 項：高的雙燈路燈
    }
  }
  // 門：畫上門框和門墊，從外面看得出入口在哪
  for (const key of M.doors) {
    const [x, y] = key.split(',').map(Number), X = x * TILE, Y = y * TILE;
    R_(X + 2, Y + 2, 12, 12, '#7a5a2a'); R_(X + 3, Y + 3, 10, 10, '#a07a3a');
    g.fillStyle = '#5a3f1a'; for (let k = 0; k < 3; k++) g.fillRect(X + 4, Y + 5 + k * 3, 8, 1);
  }
  // 第 186 項：雜草、小花、落葉是每一幀另外畫在地圖「上面」的（才會隨風搖擺）→ 會被物件蓋住的那些直接拿掉
  //   做一張「物件遮罩」：所有家具、拒馬、灌木、空地小擺設（含外框）、車子、路燈、公園拱門、地下室出口；
  //   一株草／花畫出來的範圍裡只要碰到遮罩（不透明的地方，影子不算）就不放
  {
    const mk = mkL(), mg = mk.getContext('2d', { willReadFrequently: true });
    mg.drawImage(blockL, 0, 0);
    for (const v of vehiclesSorted(M)) {
      if (!v.kind && (M.t[v.y * M.w + v.x] !== T_CAR || M.t[v.y * M.w + v.x + 1] !== T_CAR)) continue;
      const [sx, sy] = vehRect(v); mg.drawImage(v.kind ? bigSprite(v) : carSprite(v), sx, sy);
    }
    if (town) for (const l of M.lamps) {
      const tx = Math.floor(l.x / TILE), ty = Math.floor(l.y / TILE), carAt = (x, y) => M.t[y * M.w + x] === T_CAR;
      if (carAt(tx, ty) || carAt(tx, ty - 1)) { mg.fillStyle = '#000'; mg.fillRect(l.x - 18, l.y, 36, 8); } else drawLamp(mg, l, true);
    }
    mg.fillStyle = '#000';
    for (const gt of M.parkGates || []) { const [ax, ay] = gt.p0, [bx, by] = gt.p1; mg.fillRect(Math.min(ax, bx) * TILE - 2, Math.min(ay, by) * TILE - 18, (Math.abs(bx - ax) + 1) * TILE + 4, (Math.abs(by - ay) + 1) * TILE + 18); }
    const MW = mk.width, MH = mk.height;
    const coverOf = md => (x0, y0, x1, y1) => {
      for (let y = Math.max(0, y0); y <= Math.min(MH - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(MW - 1, x1); x++) if (md[(y * MW + x) * 4 + 3] >= 150) return true;
      return false;
    };
    // 第 189 項：可以搜的箱子（每一幀另外畫在地圖上面）放在「高物件的圖蓋得到」的地方 → 挪到附近的空位
    //   高物件＝會在角色走到後面時「再蓋一次」的東西：家具、拒馬、護欄、貨櫃（blockL）、汽車、公車、貨車、路燈、公園拱門
    //   箱子那一格裡（左右各留 3 像素，避開旁邊物件的外框）有它們的不透明像素＝被南邊的物件往上凸出的部分蓋到了
    //   挪的位置：3 格內（找不到再放寬到 6 格）同一種地面、同一棟建築、走得到、沒有門／擺設／別的箱子、本身也沒被蓋到；真的找不到才拿掉
    {
      const tall = coverOf(mg.getImageData(0, 0, MW, MH).data);
      const hitC = (x, y) => tall(x * TILE + 3, y * TILE + 2, x * TILE + 12, y * TILE + 14);
      const W0 = M.w, H0 = M.h, sx0 = Math.floor(M.spawn.x / TILE), sy0 = Math.floor(M.spawn.y / TILE);
      const reach = new Uint8Array(W0 * H0), q = [[sx0, sy0]]; reach[sy0 * W0 + sx0] = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, i = ny * W0 + nx; if (nx < 0 || ny < 0 || nx >= W0 || ny >= H0 || reach[i] || solidMove(M.t[i])) continue; reach[i] = 1; q.push([nx, ny]); } }
      const taken = (x, y, self) => M.containers.some(o => o !== self && o.tx === x && o.ty === y);
      let moved = 0, dropped = 0;
      for (let k = M.containers.length - 1; k >= 0; k--) {
        const c = M.containers[k], i0 = c.ty * W0 + c.tx, v0 = M.t[i0];
        if (c.kind === 'cargo' || !(v0 === T_G || v0 === T_FLOOR) || !hitC(c.tx, c.ty)) continue;   // 貨車後門的貨櫃跟著車子，不挪
        let best = null;
        for (const R0 of [3, 6]) {
          let bd = 1e9;
          for (let y = c.ty - R0; y <= c.ty + R0; y++) for (let x = c.tx - R0; x <= c.tx + R0; x++) {
            if (x < 1 || y < 1 || x >= W0 - 1 || y >= H0 - 1) continue;
            const i = y * W0 + x;
            if (M.t[i] !== v0 || !reach[i] || M.fst[i] !== M.fst[i0] || (v0 === T_G && M.zone[i] !== M.zone[i0]) || M.furn[i] || M.doors.has(x + ',' + y) || taken(x, y, c) || hitC(x, y)) continue;
            if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => M.doors.has((x + a) + ',' + (y + b)))) continue;
            const d = Math.abs(x - c.tx) + Math.abs(y - c.ty); if (d < bd) { bd = d; best = [x, y]; }
          }
          if (best) break;
        }
        if (best) {
          c.tx = best[0]; c.ty = best[1]; c.x = c.tx * TILE + 8; c.y = c.ty * TILE + 9; moved++;
          if (c.kind === 'cabinet' || c.kind === 'filing' || c.kind === 'fridge') {   // 櫃子類：重新看旁邊有沒有牆可以靠
            const w = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([dx, dy]) => M.t[(c.ty + dy) * W0 + c.tx + dx] === T_WALL);
            c.wall = w || null; c.fallen = !w; if (!w) c.fallDir = Math.random() < .5 ? -1 : 1;
          }
        } else { M.containers.splice(k, 1); dropped++; }
      }
      M.boxMoved = moved; M.boxDropped = dropped;            // 測試用
    }
    mg.drawImage(passL, 0, 0); mg.drawImage(hedgeL, 0, 0);   // 第 233 項：森林邊緣（葉團會鼓出來一點）也算，草不長在葉子上；箱子不用避開它（不會每一幀蓋到角色）
                                                             // 草和花的遮罩：再加上走得過去的擺設、地下室出口
    if (M.hatch) drawHatch(mg, M.hatch);
    if (!M.deco) return c;
    const covered = coverOf(mg.getImageData(0, 0, MW, MH).data);
    const PLANT = new Set(['tuft', 'dry', 'weed', 'flower', 'fern', 'leaf', 'tall', 'sapling']);   // 第 233 項：加上高草、小樹苗
    let before = 0; for (const row of M.deco) before += row.length;
    for (let r = 0; r < M.deco.length; r++) M.deco[r] = M.deco[r].filter(d => !PLANT.has(d.k) || !covered(Math.round(d.x) - 4, Math.round(d.y) - 9, Math.round(d.x) + 4, Math.round(d.y) + 1));
    // 第 202 項：停車場的交通錐、購物車也是每一幀畫在地圖「上面」→ 碰到拒馬、水泥護欄、車子、繳費機等物件的，
    //   在同一個停車場裡另外找位置（試 30 次，也不要和別的交通錐／購物車疊在一起）；真的找不到才拿掉
    const PROP_BOX = { cone: [-5, -10, 5, 3], cart: [-8, -9, 6, 3] };
    const propHit = (k, x, y) => { const [a, b, c2, d2] = PROP_BOX[k]; return covered(x + a, y + b, x + c2, y + d2); };
    const props = []; for (const row of M.deco) for (const d of row) if (PROP_BOX[d.k]) props.push(d);
    const overlap = (d, x, y) => props.some(o => o !== d && !o.gone && Math.abs(o.x - x) < 14 && Math.abs(o.y - y) < 12);
    let propMoved = 0, propDropped = 0;
    for (const d of props) {
      if (!propHit(d.k, d.x, d.y)) continue;
      let spot = null;
      for (let k = 0; k < 30 && !spot && d.lot; k++) { const [x, y] = parkDecoSpot(d.lot); if (!propHit(d.k, x, y) && !overlap(d, x, y)) spot = [x, y]; }
      const row = M.deco[d.y >> 4]; row.splice(row.indexOf(d), 1);
      if (spot) { d.x = spot[0]; d.y = spot[1]; M.deco[d.y >> 4].push(d); propMoved++; } else { d.gone = true; propDropped++; }
    }
    M.propMoved = propMoved; M.propDropped = propDropped;   // 測試用
    let after = 0; for (const row of M.deco) after += row.length;
    M.decoHidden = before - after;                           // 拿掉了幾株（測試用）
  }
  return c;
}

