'use strict';
// ===== 6. 畫圖 =====
const cv = $('game'), ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
// （cam 的宣告在第 6 步搬到 02b_state.js）

// 人物（約 13×20 像素，比原本大 1.5 倍）：深色外框＋腳下影子，在任何地板上都看得清楚
// o.ol：外框顏色（玩家和每種敵人不一樣）；o.hat：頭頂（頭髮／頭巾／頭盔）的顏色；o.helmet：整個頭頂都蓋住（重裝）
// 走路動畫（暫時用程式畫的）：依照「實際走了多遠」踏步 → 走越快踏越快、停下來就站好
// 回傳 ph：踏到第幾步（每 STRIDE 像素一步）、mv：有沒有在動（0~1，平滑過渡）
let FRAME = 0;                                               // 第幾幀（每次畫畫面 +1）：同一幀畫兩次時，動畫不會被算兩次
function anim(ent, stride = 11) {
  if (ent._af === FRAME) return ent._ar;
  ent._af = FRAME;
  return (ent._ar = animStep(ent, stride));
}
function animStep(ent, stride) {
  const dx = ent.x - (ent._ax == null ? ent.x : ent._ax), dy = ent.y - (ent._ay == null ? ent.y : ent._ay);
  let d = Math.hypot(dx, dy); if (d > 8) d = 0;                       // 瞬間移動（剛出現、傳送）不算
  ent._ax = ent.x; ent._ay = ent.y;
  ent._ph = (ent._ph || 0) + d / stride;
  ent._mv = (ent._mv || 0) + ((d > .05 ? 1 : 0) - (ent._mv || 0)) * Math.min(1, frameDt * 12);
  return { ph: ent._ph, mv: ent._mv };
}
function drawHuman(x, y, body, head, aim, flash, gunLen = 9, o = {}) {
  x = Math.round(x); y = Math.round(y);
  const OL = o.ol || '#111';
  // 走路：兩條腿輪流踏（一長一短）、身體每半步往上晃 1 像素
  const fr = (o.mv || 0) > .3 ? Math.floor(o.ph) % 2 : -1;
  const lh = fr < 0 ? [3, 3] : fr === 0 ? [2, 4] : [4, 2];
  const yb = y + (fr >= 0 && Math.floor(o.ph * 2) % 2 ? -1 : 0);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 6, y + 7, 13, 3); ctx.fillRect(x - 5, y + 6, 11, 1);   // 影子
  const back = Math.sin(aim) < 0;                                                    // 槍朝上時畫在身體後面
  const gun = () => {                                                                // 槍：黑色槍身＋一條亮邊
    const L = Math.round(gunLen * 1.4);
    for (let i = 4; i <= L; i++) {
      const gx = Math.round(x + Math.cos(aim) * i), gy = Math.round(yb + Math.sin(aim) * i);
      ctx.fillStyle = '#151515'; ctx.fillRect(gx, gy, 2, 2);
      ctx.fillStyle = '#5a5a5a'; ctx.fillRect(gx, gy, 1, 1);
    }
  };
  if (back) gun();
  ctx.fillStyle = OL;                                                                // 外框：腿、身體、頭各自一塊，輪廓比較像人
  ctx.fillRect(x - 5, y + 4, 5, lh[0] + 2); ctx.fillRect(x, y + 4, 5, lh[1] + 2);
  ctx.fillRect(x - 6, yb - 3, 13, 9); ctx.fillRect(x - 5, yb - 11, 11, 9);
  ctx.fillStyle = flash ? '#fff' : '#2a2a30'; ctx.fillRect(x - 4, y + 5, 3, lh[0]); ctx.fillRect(x + 1, y + 5, 3, lh[1]);   // 腿
  ctx.fillStyle = flash ? '#fff' : body; ctx.fillRect(x - 5, yb - 2, 11, 7);         // 身體
  if (!flash) {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x - 5, yb - 2, 2, 6);     // 身體亮面
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 5, yb + 3, 11, 1);           // 腰帶
  }
  ctx.fillStyle = flash ? '#fff' : head; ctx.fillRect(x - 4, yb - 10, 9, 7);         // 頭
  if (!flash && o.hat) { ctx.fillStyle = o.hat; ctx.fillRect(x - 4, yb - 10, 9, o.helmet ? 4 : 2); if (o.helmet) ctx.fillRect(x - 5, yb - 7, 11, 1); }
  const ex = Math.cos(aim) > 0 ? 1 : -3;
  ctx.fillStyle = '#111'; ctx.fillRect(x + ex, yb - 7, 1, 2); ctx.fillRect(x + ex + 2, yb - 7, 1, 2);   // 眼睛
  if (!back) gun();
}
// ===== 敵人：武裝浣熊（第 249 項：原本的凝膠怪物全部改成浣熊；身形和商人浣熊一樣，越強的身上裝備越完整）=====
// weapon：手上拿的東西（GUN_SPR 的小圖）
// band 紅頭巾、rag 破布衣服、cap 鴨舌帽、vest 背心、plate 防彈板、helm 頭盔（耳朵從頭盔兩側的洞冒出來）、visor 透明面罩、pads 護肩
// scale：體型放大（重裝浣熊比較大隻）；tall：從腳往上多高（血條、屋頂遮擋用）
const RACC = {
  dog:     { weapon: 'saber',    band: '#c83a2a', tall: 20 },                                                   // 軍刀浣熊
  spitlow: { weapon: 'pistol_b', rag: '#8a6a44', tall: 20 },                                                    // 小混混浣熊
  raider:  { weapon: 'pistol',   cap: '#4a5a3a', vest: '#5a6248', tall: 21 },                                   // 手槍浣熊
  riot:    { weapon: 'shotgun',  helm: '#1e2a44', visor: true, vest: '#2a3450', plate: '#3e4a68', tall: 23 },   // 鎮暴浣熊（盾牌另外畫：drawShield）
  heavy:   { weapon: 'shotgun',  helm: '#3a4430', vest: '#4a5438', plate: '#5e6a46', pads: true, scale: 1.25, tall: 28 },   // 重裝浣熊
};
const monTop = e => Math.round(e.y) + 6 - RACC[e.type].tall;   // 敵人頭頂的 y（血條畫在這上面）
function drawMonster(e) {
  const G = RACC[e.type], a = anim(e, e.type === 'dog' ? 9 : 11), t = performance.now() / 1000;
  const x = Math.round(e.x), y = Math.round(e.y), lift = e.atkPh === 'lunge' ? 3 : 0;   // 軍刀浣熊撲過去時整隻跳起來
  // 攻擊前的預警：小混混浣熊開槍前、軍刀浣熊撲過去前，整隻一閃一閃發白（越接近出手越亮）
  //   鎮暴浣熊開槍前停下來瞄準時也一樣（第 250 項）
  const wind = e.T.wind || (e.T.blast && e.T.blast.wind);
  const warn = e.windT > 0 && wind ? 1 - e.windT / wind : e.atkPh === 'wind' ? 1 - e.atkT / .4 : 0;
  const wa = saberAngle(e);                                   // 軍刀揮砍時刀的角度（其他時候＝瞄準方向）
  if (G.scale) { ctx.save(); ctx.translate(x, y + 9); ctx.scale(G.scale, G.scale); ctx.translate(-x, -(y + 9)); }
  drawRaccoon(x, y, lift, e.aim, G, a, e.flash > 0 ? 1 : 0, wa);
  if (warn > 0 && (t * 12 | 0) % 2) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * warn * .6; drawRaccoon(x, y, lift, e.aim, G, a, 2, wa); ctx.globalAlpha = ga; }
  if (G.scale) ctx.restore();
  drawSlash(e, x, y - lift);
}
// 軍刀浣熊揮砍的刀角度（第 250 項）：前搖時刀慢慢舉到頭上 → 衝出去時從上往下劈 → 硬直時刀慢慢收回來
function saberAngle(e) {
  if (e.type !== 'dog' || !e.atkPh) return e.aim;
  const f = Math.cos(e.aim) > 0 ? 1 : -1;
  if (e.atkPh === 'wind') return e.aim - f * 1.3 * clamp(1 - e.atkT / .4, 0, 1);
  if (e.atkPh === 'lunge') return e.aim - f * 1.3 + f * 2.3 * clamp(1 - e.atkT / .12, 0, 1);
  return e.aim + f * clamp(e.atkT / .5, 0, 1);                // rec：劈到底，再慢慢收回
}
// 揮刀的刀光：衝出去的時候和劈完的一小段時間，前方出現一道白色的弧線，慢慢淡掉
function drawSlash(e, x, y) {
  if (e.type !== 'dog' || !(e.atkPh === 'lunge' || (e.atkPh === 'rec' && e.atkT > .38))) return;
  const f = Math.cos(e.aim) > 0 ? 1 : -1, k = e.atkPh === 'lunge' ? 1 : (e.atkT - .38) / .12;
  const a0 = e.aim - f * 1.1, a1 = e.atkPh === 'lunge' ? e.aim - f * 1.1 + f * 2.1 * clamp(1 - e.atkT / .12, .2, 1) : e.aim + f;
  const ga = ctx.globalAlpha; ctx.save(); ctx.lineCap = 'round';
  ctx.globalAlpha = ga * .35 * k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 13, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
  ctx.globalAlpha = ga * .9 * k; ctx.strokeStyle = '#f4faff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 13, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
  ctx.restore();
}
// 畫一隻浣熊敵人：(x, y) 腳的位置、lift 離地多高、G 裝備；F：0 正常、1 被打中閃白、2 疊在上面的白色預警光（不畫影子和武器）
// wa：武器的角度（軍刀揮砍時和瞄準方向不一樣；沒給＝瞄準方向）
function drawRaccoon(x, y, lift, aim, G, o, F, wa = aim) {
  const FUR = '#7a7a82', LIGHT = '#9a9aa2', BELLY = '#c8c8cc', LEG = '#2a2a30', OL = '#16161c';
  const C = col => F ? '#fff' : col, R = (x0, y0, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x0, y0, w, h); };
  const Q = (x0, y0, w, h, col) => R(x0, y0, w, h, F === 2 ? '#fff' : col);         // 外框：被打中時維持深色，預警光時也變白
  const fr = (o.mv || 0) > .3 ? Math.floor(o.ph) % 2 : -1;
  const lh = fr < 0 ? [3, 3] : fr === 0 ? [2, 4] : [4, 2];
  const yb = y - lift + (fr >= 0 && Math.floor(o.ph * 2) % 2 ? -1 : 0), yl = y - lift;
  const face = Math.cos(aim) > 0 ? 1 : -1, back = Math.sin(aim) < 0;
  if (F !== 2) { R(x - 6, y + 7, 13, 3, 'rgba(0,0,0,.4)'); R(x - 5, y + 6, 11, 1, 'rgba(0,0,0,.4)'); }   // 影子（跳起來時留在地上）
  const weapon = () => { if (F !== 2) drawGun(G.weapon, x, yb + 1, wa, { paw: C(FUR) }); };
  // 條紋尾巴：在背後，走路時上下晃
  const sway = fr >= 0 ? (fr ? -1 : 1) : Math.round(Math.sin(performance.now() / 300));
  const tx = face > 0 ? x - 11 : x + 5, ty = yb - 1 + sway;
  Q(tx - 1, ty - 1, 8, 7, OL); R(tx, ty, 6, 5, C(FUR)); R(tx + 1, ty, 1, 5, C(LEG)); R(tx + 4, ty, 1, 5, C(LEG));
  if (back) weapon();
  // 外框：腿、身體、頭、耳朵；背心、護肩、頭盔比較大，外框也跟著大
  Q(x - 5, yl + 4, 5, lh[0] + 2, OL); Q(x, yl + 4, 5, lh[1] + 2, OL);
  Q(x - 6, yb - 3, 13, 9, OL); Q(x - 5, yb - 11, 11, 9, OL); Q(x - 5, yb - 13, 4, 3, OL); Q(x + 2, yb - 13, 4, 3, OL);
  if (G.vest) Q(x - 7, yb - 3, 15, 9, OL);
  if (G.pads) { Q(x - 8, yb - 4, 4, 5, OL); Q(x + 5, yb - 4, 4, 5, OL); }
  if (G.helm) Q(x - 6, yb - 13, 13, 6, OL);
  R(x - 4, yl + 5, 3, lh[0], C(LEG)); R(x + 1, yl + 5, 3, lh[1], C(LEG));            // 腿
  R(x - 5, yb - 2, 11, 7, C(FUR)); R(x - 2, yb - 1, 5, 5, C(BELLY));                  // 身體、肚子
  if (G.rag) {                                                                        // 破布衣服：下擺破破爛爛、有補丁
    R(x - 5, yb - 2, 11, 5, C(G.rag)); R(x - 4, yb + 3, 2, 1, C(G.rag)); R(x + 1, yb + 3, 3, 1, C(G.rag));
    R(x - 2, yb - 1, 1, 1, C('#6a4e30')); R(x + 2, yb + 1, 1, 1, C('#6a4e30'));
  }
  if (G.vest) {                                                                       // 背心；有防彈板的再加一塊板子和兩個彈匣袋
    R(x - 6, yb - 2, 13, 7, C(G.vest)); R(x - 6, yb - 2, 13, 1, C(G.plate || G.vest));
    if (G.plate) { R(x - 4, yb, 9, 4, C(G.plate)); if (!F) { R(x - 3, yb + 1, 2, 2, 'rgba(0,0,0,.25)'); R(x + 2, yb + 1, 2, 2, 'rgba(0,0,0,.25)'); } }
    if (!F) R(x - 6, yb + 4, 13, 1, 'rgba(0,0,0,.35)');
  }
  if (G.pads) { R(x - 7, yb - 3, 3, 4, C(G.plate)); R(x + 5, yb - 3, 3, 4, C(G.plate)); }   // 護肩
  // 頭：灰毛、黑色眼罩、白色口鼻、圓耳朵
  R(x - 4, yb - 10, 9, 7, C(FUR)); R(x - 4, yb - 10, 9, 1, C(LIGHT));
  R(x - 4, yb - 12, 2, 2, C(FUR)); R(x + 3, yb - 12, 2, 2, C(FUR));
  R(x - 4, yb - 8, 9, 2, C('#26262c'));
  const mx = face > 0 ? x + 1 : x - 4;
  R(mx, yb - 6, 4, 3, C(BELLY)); R(face > 0 ? mx + 3 : mx, yb - 6, 1, 1, C('#111'));   // 口鼻、鼻子
  const ex = face > 0 ? 1 : -3;
  R(x + ex, yb - 8, 1, 2, C('#f0f0f0')); R(x + ex + 2, yb - 8, 1, 2, C('#f0f0f0'));     // 眼睛（黑眼罩裡的白點）
  if (G.band) { R(x - 4, yb - 10, 9, 2, C(G.band)); R(face > 0 ? x - 6 : x + 5, yb - 9, 2, 1, C(G.band)); R(face > 0 ? x - 7 : x + 6, yb - 8, 2, 1, C(G.band)); }   // 紅頭巾＋飄在腦後的布條
  if (G.cap) { R(x - 4, yb - 11, 9, 3, C(G.cap)); R(face > 0 ? x + 3 : x - 6, yb - 9, 4, 1, C(G.cap)); if (!F) R(x - 4, yb - 11, 9, 1, 'rgba(255,255,255,.15)'); }   // 鴨舌帽（帽簷朝前）
  if (G.helm) {
    R(x - 5, yb - 12, 11, 4, C(G.helm)); R(x - 6, yb - 9, 13, 1, C(G.helm)); if (!F) R(x - 5, yb - 12, 11, 1, 'rgba(255,255,255,.18)');
    for (const ox of [x - 5, x + 2]) { Q(ox, yb - 16, 4, 5, OL); R(ox + 1, yb - 15, 2, 3, C(FUR)); R(ox + 1, yb - 15, 2, 1, C(BELLY)); }   // 耳朵從頭盔兩側冒出來
    Q(x - 1, yb - 13, 3, 1, OL);                                                      // 頭盔中間的稜線
    if (G.visor && !F) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * .55; R(x - 4, yb - 8, 9, 3, '#8ac8f0'); ctx.globalAlpha = ga; R(x - 4, yb - 8, 9, 1, '#c8ecff'); }   // 透明面罩
  }
  if (!back) weapon();
}

// ===== 主角（直立的小狐狸）和商人（直立的浣熊）=====
// 和人物一樣大（約 13×20），兩隻腳走路、會拿槍；尾巴在背後，跟著走路晃
const ANIMAL = {
  fox:     { fur: '#d9762a', light: '#f0a050', belly: '#f2e6d4', leg: '#3a2414', ol: '#2a1206', ear: 'pointy', tail: 'fox', scarf: '#c83a2a', pack: '#6a4a2a' },
  raccoon: { fur: '#7a7a82', light: '#9a9aa2', belly: '#c8c8cc', leg: '#2a2a30', ol: '#16161c', ear: 'round', tail: 'ring', mask: true, glasses: true, apron: '#8a5a30' },
};
// ---- 手上的槍（像素小圖） ----
// 每把槍畫成「朝右」的小圖，顏色和背包裡的圖示一樣；畫的時候跟著瞄準方向旋轉，朝左時上下翻轉（彈匣、握把永遠朝下）
// w, h：圖的大小；ax, ay：握把（手的位置）；fx, fy：長槍另一隻手扶的位置（護木）
const GUN_SPR = {
  pistol_b: { w: 7, h: 5, ax: 1, ay: 3, draw: P => {           // 基本手槍：舊舊的灰色、握把纏膠帶、有鏽斑
    P(0, 0, 6, 2, '#8a8f96'); P(0, 0, 6, 1, '#b4b9c0'); P(3, 1, 1, 1, '#8a5a3a'); P(6, 1, 1, 1, '#3a3d42');
    P(0, 2, 2, 3, '#5e544a'); P(0, 3, 2, 1, '#a89a7a'); P(2, 2, 1, 1, '#6e737a'); } },
  pistol: { w: 8, h: 5, ax: 1, ay: 3, draw: P => {             // 手槍：黑色滑套＋握把
    P(0, 0, 7, 2, '#3e434b'); P(0, 0, 7, 1, '#6a717c'); P(7, 1, 1, 1, '#16181b');
    P(0, 2, 2, 3, '#26292e'); P(2, 2, 2, 1, '#30343a'); } },
  smg: { w: 11, h: 6, ax: 4, ay: 4, draw: P => {               // 衝鋒槍：短槍托、槍身、往下的直彈匣
    P(0, 1, 2, 1, '#4a4f57'); P(0, 1, 1, 2, '#4a4f57');
    P(2, 0, 7, 3, '#3a3e45'); P(2, 0, 7, 1, '#646a74'); P(9, 1, 2, 1, '#2a2d32');
    P(6, 3, 2, 3, '#2a2d32'); P(6, 3, 1, 3, '#3e424a'); P(3, 3, 2, 2, '#26292e'); } },
  shotgun: { w: 15, h: 5, ax: 5, ay: 4, fx: 11, fy: 2, pump: true, draw: P => {   // 霰彈槍：木頭槍托、粗槍管（護木另外畫，換彈時會動）
    P(0, 1, 4, 3, '#7a4e28'); P(0, 1, 4, 1, '#94633a');
    P(4, 0, 4, 3, '#3a3e45'); P(4, 0, 4, 1, '#5a606a'); P(4, 3, 2, 2, '#6a4220');
    P(8, 0, 7, 1, '#3a3e45'); P(8, 1, 7, 1, '#2a2d32'); } },
  saber: { w: 14, h: 5, ax: 1, ay: 3, draw: P => {             // 軍刀（第 249 項：軍刀浣熊拿的）：木頭握把、金色護手、微彎的刀身、亮亮的刀尖
    P(0, 2, 3, 2, '#4a2e1a'); P(3, 1, 1, 4, '#c9a040'); P(2, 4, 2, 1, '#c9a040');
    P(4, 1, 6, 1, '#d8dde4'); P(4, 2, 6, 1, '#9aa2ac'); P(10, 0, 3, 1, '#e8ecf0'); P(10, 1, 2, 1, '#9aa2ac'); P(13, 0, 1, 1, '#fff'); } },
  rifle: { w: 16, h: 7, ax: 6, ay: 5, fx: 11, fy: 3, draw: P => {   // 突擊步槍：槍托、綠灰色槍身、瞄具、彎彈匣
    P(0, 2, 4, 3, '#3a3e45'); P(0, 2, 4, 1, '#5a606a');
    P(4, 1, 7, 3, '#4a5040'); P(4, 1, 7, 1, '#6a7258'); P(11, 2, 5, 1, '#2a2d32');
    P(6, 0, 4, 1, '#1e2024'); P(9, 0, 1, 1, '#5a9ad0');
    P(8, 4, 2, 1, '#2a2d32'); P(9, 5, 2, 1, '#2a2d32'); P(10, 6, 2, 1, '#2a2d32'); P(5, 4, 2, 2, '#30342c'); } },
};
const GUN_HAND = 3;                                           // 握把離身體中心幾像素
// 槍口離角色中心多遠（子彈、槍口火光從這裡出來）
const muzzleDist = id => GUN_SPR[id] ? GUN_HAND + GUN_SPR[id].w - GUN_SPR[id].ax : 12;
function gunCanvas(id) {                                      // 第一次用到時畫一張小圖（加 1 像素深色外框），之後重複用
  const S = GUN_SPR[id]; if (S.cv) return S.cv;
  const c = document.createElement('canvas'); c.width = S.w + 2; c.height = S.h + 2;
  const g = c.getContext('2d');
  S.draw((x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x + 1, y + 1, w, h); });
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data, W = c.width, a = i => d[i * 4 + 3] > 0, out = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (a(i)) continue;
    if ((x > 0 && a(i - 1)) || (x < W - 1 && a(i + 1)) || (y > 0 && a(i - W)) || (y < c.height - 1 && a(i + W))) out.push(i);
  }
  for (const i of out) { d[i * 4] = 10; d[i * 4 + 1] = 10; d[i * 4 + 2] = 14; d[i * 4 + 3] = 230; }
  g.putImageData(img, 0, 0);
  return S.cv = c;
}
// 畫手上的槍：(x, y) 身體中心、aim 方向；o.reload 換彈中（槍往下斜）、o.paw 爪子的顏色
function drawGun(id, x, y, aim, o = {}) {
  const S = GUN_SPR[id]; if (!S) return;
  const flip = Math.cos(aim) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(aim); ctx.scale(1, flip);
  if (o.reload) ctx.rotate(.35);                              // 換彈：槍口往下斜
  ctx.translate(GUN_HAND - S.ax, -S.ay);                      // 握把對準手的位置
  ctx.drawImage(gunCanvas(id), -1, -1);
  if (S.pump) {                                               // 霰彈槍的護木：裝填時一前一後動
    const px = 9 - (o.reload ? Math.round(Math.abs(Math.sin(performance.now() / 70)) * 2) : 0);
    ctx.fillStyle = '#0a0a0e'; ctx.fillRect(px - 1, 0, 6, 4);
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(px, 1, 4, 2); ctx.fillStyle = '#a8743e'; ctx.fillRect(px, 1, 4, 1);
  }
  if (o.paw) {                                                // 爪子：一隻握把手；長槍另一隻扶在護木上
    ctx.fillStyle = o.paw; ctx.fillRect(S.ax, S.ay - 1, 2, 2);
    if (S.fx) ctx.fillRect(S.fx - (S.pump && o.reload ? Math.round(Math.abs(Math.sin(performance.now() / 70)) * 2) : 0), S.fy, 2, 2);
  }
  ctx.restore();
}
function drawAnimal(x, y, aim, gunLen, A, o = {}) {
  x = Math.round(x); y = Math.round(y);
  const fr = (o.mv || 0) > .3 ? Math.floor(o.ph) % 2 : -1;
  const lh = fr < 0 ? [3, 3] : fr === 0 ? [2, 4] : [4, 2];
  const yb = y + (fr >= 0 && Math.floor(o.ph * 2) % 2 ? -1 : 0);
  const face = Math.cos(aim) > 0 ? 1 : -1, back = Math.sin(aim) < 0;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 6, y + 7, 13, 3); ctx.fillRect(x - 5, y + 6, 11, 1);   // 影子
  // 尾巴：在背後（面向的反方向），走路時上下晃
  const sway = fr >= 0 ? (fr ? -1 : 1) : Math.round(Math.sin(performance.now() / 300));
  const tx = face > 0 ? x - 11 : x + 5, ty = yb - 1 + sway;
  ctx.fillStyle = A.ol; ctx.fillRect(tx - 1, ty - 1, 8, 7);
  if (A.tail === 'fox') {                       // 狐狸：蓬鬆的大尾巴，尾巴尖是白色
    ctx.fillStyle = A.fur; ctx.fillRect(tx, ty, 6, 5); ctx.fillStyle = A.light; ctx.fillRect(tx, ty, 6, 1);
    ctx.fillStyle = A.belly; ctx.fillRect(face > 0 ? tx : tx + 4, ty + 1, 2, 3);
  } else {                                      // 浣熊：一圈一圈的條紋尾巴
    ctx.fillStyle = A.fur; ctx.fillRect(tx, ty, 6, 5);
    ctx.fillStyle = '#2a2a30'; ctx.fillRect(tx + 1, ty, 1, 5); ctx.fillRect(tx + 4, ty, 1, 5);
  }
  const gun = () => {                           // 槍：有指定哪一把就畫真正的樣子；沒有（例如商人）就畫一根短棒
    if (o.gun && GUN_SPR[o.gun]) { drawGun(o.gun, x, yb + 1, aim, { reload: o.reload, paw: A.fur }); return; }
    const L = Math.round(gunLen * 1.4);
    for (let i = 4; i <= L; i++) {
      const gx = Math.round(x + Math.cos(aim) * i), gy = Math.round(yb + Math.sin(aim) * i);
      ctx.fillStyle = '#151515'; ctx.fillRect(gx, gy, 2, 2); ctx.fillStyle = '#5a5a5a'; ctx.fillRect(gx, gy, 1, 1);
    }
  };
  if (back) gun();
  // 外框：腿、身體、頭、耳朵
  ctx.fillStyle = A.ol;
  ctx.fillRect(x - 5, y + 4, 5, lh[0] + 2); ctx.fillRect(x, y + 4, 5, lh[1] + 2);
  ctx.fillRect(x - 6, yb - 3, 13, 9); ctx.fillRect(x - 5, yb - 11, 11, 9);
  if (A.ear === 'pointy') { ctx.fillRect(x - 5, yb - 15, 4, 5); ctx.fillRect(x + 2, yb - 15, 4, 5); }
  else { ctx.fillRect(x - 5, yb - 13, 4, 3); ctx.fillRect(x + 2, yb - 13, 4, 3); }
  ctx.fillStyle = A.leg; ctx.fillRect(x - 4, y + 5, 3, lh[0]); ctx.fillRect(x + 1, y + 5, 3, lh[1]);   // 腿（深色的「襪子」）
  ctx.fillStyle = A.fur; ctx.fillRect(x - 5, yb - 2, 11, 7);                                         // 身體
  ctx.fillStyle = A.belly; ctx.fillRect(x - 2, yb - 1, 5, 5);                                         // 肚子
  if (A.apron) { ctx.fillStyle = A.apron; ctx.fillRect(x - 3, yb, 7, 5); ctx.fillRect(x - 1, yb - 2, 3, 2); }   // 浣熊的圍裙
  if (A.pack) { ctx.fillStyle = A.pack; ctx.fillRect(face > 0 ? x - 6 : x + 3, yb - 1, 4, 5); }      // 狐狸背上的小背包
  if (A.scarf) { ctx.fillStyle = A.scarf; ctx.fillRect(x - 5, yb - 3, 11, 2); ctx.fillRect(face > 0 ? x - 5 : x + 3, yb - 1, 3, 3); }   // 圍巾
  ctx.fillStyle = A.fur; ctx.fillRect(x - 4, yb - 10, 9, 7);                                         // 頭
  ctx.fillStyle = A.light; ctx.fillRect(x - 4, yb - 10, 9, 1);
  // 耳朵：狐狸尖耳朵（耳尖深色、裡面淺色）；浣熊圓耳朵
  if (A.ear === 'pointy') {
    for (const ex0 of [x - 4, x + 3]) { ctx.fillStyle = A.fur; ctx.fillRect(ex0, yb - 13, 2, 3); ctx.fillStyle = '#2a1206'; ctx.fillRect(ex0, yb - 14, 2, 1); ctx.fillStyle = A.belly; ctx.fillRect(ex0 + (ex0 < x ? 1 : 0), yb - 12, 1, 2); }
  } else { ctx.fillStyle = A.fur; ctx.fillRect(x - 4, yb - 12, 2, 2); ctx.fillRect(x + 3, yb - 12, 2, 2); }
  // 臉：狐狸是白色的口鼻（朝面向的方向）；浣熊是黑色眼罩
  const mx = face > 0 ? x + 1 : x - 4;
  if (A.mask) { ctx.fillStyle = '#26262c'; ctx.fillRect(x - 4, yb - 8, 9, 2); }
  ctx.fillStyle = A.belly; ctx.fillRect(mx, yb - 6, 4, 3);
  ctx.fillStyle = '#111'; ctx.fillRect(face > 0 ? mx + 3 : mx, yb - 6, 1, 1);                       // 鼻子
  const ex = face > 0 ? 1 : -3;
  ctx.fillStyle = A.mask ? '#f0f0f0' : '#111'; ctx.fillRect(x + ex, yb - 8, 1, 2); ctx.fillRect(x + ex + 2, yb - 8, 1, 2);   // 眼睛
  if (A.glasses) { ctx.fillStyle = '#d8c070'; ctx.fillRect(x + ex - 1, yb - 9, 3, 1); ctx.fillRect(x + ex + 1, yb - 9, 3, 1); }   // 圓眼鏡（簡化）
  if (!back) gun();
}

// 外框、頭頂的樣式：玩家深藍外框＋棕髮；掠奪者暗紅外框＋紅頭巾；重裝深綠外框＋頭盔；鎮暴警察深藍頭盔
const LOOK = { player: { ol: '#0b1a2e', hat: '#5a3a22' }, raider: { ol: '#3a0a0a', hat: '#b8362a' },
               heavy: { ol: '#141c0e', hat: '#2c3624', helmet: true }, trader: { ol: '#1a1226', hat: '#3a2a4a' },
               riot: { ol: '#081020', hat: '#18223a', helmet: true } };
// 鎮暴警察的透明防暴盾：擋在面向的那一側；護甲剩一半以下會出現裂痕
function drawShield(e) {
  const ux = Math.cos(e.aim), uy = Math.sin(e.aim), cx = e.x + ux * 8, cy = e.y - 2 + uy * 8, crack = e.armor < e.T.armor / 2;
  for (let t = -7; t <= 7; t++) {
    const x = Math.round(cx - uy * t), y = Math.round(cy + ux * t);
    ctx.fillStyle = Math.abs(t) === 7 ? '#e8f8ff' : 'rgba(140,210,240,.55)'; ctx.fillRect(x, y, 2, 2);   // 透明的防暴盾（第 249 項：從綠色晶體盾改成淡藍色）
    if (crack && (t === -2 || t === 3)) { ctx.fillStyle = '#e8f4ff'; ctx.fillRect(x + Math.round(ux), y + Math.round(uy), 1, 1); }
  }
}
// 瘋狗（約 21×13 像素）：身體、頭、耳朵、尾巴、四條腿，暗棕外框
function drawDog(e) {
  const x = Math.round(e.x), f = Math.cos(e.aim) > 0 ? 1 : -1, fl = e.flash > 0;
  // 跑步動畫：四條腿兩兩交替（對角的腿一起），身體跟著上下晃；每 9 像素踏一步
  const a = anim(e, 9), fr = a.mv > .3 ? Math.floor(a.ph) % 2 : -1;
  const y = Math.round(e.y) + (fr >= 0 && Math.floor(a.ph * 2) % 2 ? -1 : 0), gy = Math.round(e.y);   // y：身體（會晃）、gy：地面
  const legH = i => fr < 0 ? 3 : (i % 2 === fr ? 1 : 4);
  const hx = f > 0 ? x + 5 : x - 10;                                                 // 頭的位置（朝前）
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 8, gy + 6, 17, 3);             // 影子
  ctx.fillStyle = '#1e1208';                                                         // 外框
  ctx.fillRect(x - 8, y - 3, 17, 8); ctx.fillRect(hx - 1, y - 7, 8, 8);
  [-6, -3, 2, 5].forEach((lx, i) => ctx.fillRect(x + lx - 1, y + 4, 4, legH(i) + 1));
  ctx.fillRect(f > 0 ? x - 11 : x + 8, y - 5, 4, 4);                               // 尾巴
  ctx.fillStyle = fl ? '#fff' : '#3a2614'; [-6, -3, 2, 5].forEach((lx, i) => ctx.fillRect(x + lx, y + 4, 2, legH(i)));   // 腿
  ctx.fillStyle = fl ? '#fff' : e.T.body; ctx.fillRect(x - 7, y - 2, 15, 6);         // 身體
  ctx.fillRect(f > 0 ? x - 10 : x + 8, y - 4, 3, 2);                                 // 尾巴
  ctx.fillRect(hx, y - 6, 6, 6);                                                     // 頭
  if (!fl) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 7, y - 2, 15, 1);            // 背上比較深
    ctx.fillStyle = '#4a3018'; ctx.fillRect(f > 0 ? hx + 4 : hx, y - 3, 2, 3);      // 嘴巴
    ctx.fillRect(f > 0 ? hx : hx + 4, y - 8, 2, 2);                                 // 耳朵
  }
  ctx.fillStyle = '#ff3a2a'; ctx.fillRect(f > 0 ? hx + 3 : hx + 2, y - 5, 1, 1);     // 紅眼睛
}
// 立體箱子的樣子：[寬, 頂面高, 正面高, 頂面顏色, 正面顏色, 細節(x, 左, 上, 寬, 頂高, 正面高, 搜空了沒)]
const BP = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const BOX3D = {
  crate:    [12, 5, 7, '#a07444', '#7a5430', (x, L, T, w, th, fh, e) => {          // 木箱：頂面木板紋、正面木條＋鐵角
    if (!e) for (let k = 3; k < w; k += 4) BP(L + k, T + 1, 1, th - 1, '#86603a');
    BP(L, T + th + 3, w, 1, '#5e3e22'); BP(L + 2, T + th, 1, fh, '#5e3e22'); BP(L + w - 3, T + th, 1, fh, '#5e3e22');
    BP(L, T + th + fh - 2, 2, 2, '#6a6a6e'); BP(L + w - 2, T + th + fh - 2, 2, 2, '#6a6a6e'); }],
  cabinet:  [10, 3, 13, '#6a7a90', '#56657a', (x, L, T, w, th, fh) => {             // 櫃子：兩扇門、把手
    BP(x, T + th + 1, 1, fh - 2, '#3d4858'); BP(x - 2, T + th + 5, 1, 3, '#d0d0d0'); BP(x + 1, T + th + 5, 1, 3, '#d0d0d0'); BP(L, T + th + fh - 1, w, 1, '#2a3240'); }],
  filing:   [10, 3, 13, '#7a8088', '#6a7078', (x, L, T, w, th, fh) => {             // 檔案櫃：三個抽屜
    for (let k = 0; k < 3; k++) { BP(L + 1, T + th + 1 + k * 4, w - 2, 1, '#4a5058'); BP(x - 1, T + th + 3 + k * 4, 2, 1, '#e0e0e0'); } }],
  fridge:   [10, 3, 14, '#f0f2f4', '#d8dcde', (x, L, T, w, th, fh) => {             // 冰箱：上下兩扇門、把手
    BP(L, T + th + 5, w, 1, '#a8acae'); BP(L + w - 3, T + th + 2, 1, 2, '#888c90'); BP(L + w - 3, T + th + 7, 1, 4, '#888c90'); }],
  safe:     [12, 4, 9, '#5e5e60', '#3e3e40', (x, L, T, w, th, fh) => {              // 保險箱：厚重的門、金色轉盤
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#48484a'); BP(x - 2, T + th + 2, 4, 4, '#c9a040'); BP(x - 1, T + th + 3, 2, 2, '#7a5a18'); BP(L + w - 3, T + th + 3, 1, 3, '#a0a0a0'); }],
  milcrate: [16, 5, 7, '#4e6640', '#3a4e2c', (x, L, T, w, th, fh, e) => {          // 軍用物資箱：黃色斜紋、提把、扣環
    for (let k = 0; k < 4; k++) BP(L + 1 + k * 4, T + th + fh - 3, 2, 2, '#e0c040');
    BP(L, T + th + 2, 2, 2, '#1e2a16'); BP(L + w - 2, T + th + 2, 2, 2, '#1e2a16');
    if (!e) { BP(x - 1, T + 1, 2, 2, '#c9c9c9'); BP(L + 3, T + 2, w - 6, 1, '#3e5232'); } }],
  supply:   [14, 5, 6, '#5a7a48', '#4a6a3a', (x, L, T, w, th, fh) => {              // 補給箱：白色十字
    BP(x - 1, T + th + 1, 2, fh - 2, '#e8e0c0'); BP(x - 3, T + th + 2, 6, 2, '#e8e0c0'); }],
  shelf:    [10, 4, 5, '#c09a60', '#a07a44', (x, L, T, w, th, fh, e) => {           // 貨架上的紙箱：膠帶
    if (!e) BP(x, T, 1, th, '#e0d0a0'); BP(L + 1, T + th + 2, w - 2, 1, '#8a6436'); }],
  register: [10, 4, 5, '#4a4f54', '#3a3f44', (x, L, T, w, th, fh) => {              // 收銀機：螢幕、錢櫃
    BP(L + 1, T + 1, 4, 2, '#5ac8a0'); BP(L + 1, T + th + 2, w - 2, 2, '#e0c050'); }],
  desk:     [10, 3, 5, '#8f7252', '#6f5536', (x, L, T, w, th, fh) => {              // 辦公桌的抽屜
    BP(L + 1, T + th + 2, w - 2, 1, '#4a3420'); BP(x - 1, T + th + 3, 2, 1, '#d0d0d0'); }],
  // 第 158 項：工具箱（紅色鐵箱：上面有提把、正面兩個扣環）；倉庫木箱（比較大的木條箱、側面印著黑色編號）
  toolbox:  [12, 3, 6, '#c8402e', '#8e2a1c', (x, L, T, w, th, fh, e) => {
    if (!e) { BP(x - 3, T - 2, 6, 1, '#2a2a2e'); BP(x - 3, T - 1, 1, 1, '#2a2a2e'); BP(x + 2, T - 1, 1, 1, '#2a2a2e'); }   // 提把
    BP(L, T + th + 2, w, 1, '#6a1e14'); BP(L + 2, T + th + 1, 2, 2, '#d8d8d8'); BP(L + w - 4, T + th + 1, 2, 2, '#d8d8d8'); }],
  // 第 157 項：槍械櫃（深綠色鐵櫃：密碼鎖、通風孔）、證物箱（灰色塑膠箱＋黃色封條）、個人置物櫃（窄窄的藍灰色鐵櫃、上面有通風口）
  gunlocker:[12, 3, 13, '#4a5a4a', '#34423a', (x, L, T, w, th, fh) => {
    BP(x, T + th + 1, 1, fh - 2, '#1e2620'); BP(x - 3, T + th + 4, 2, 3, '#c9a040'); BP(x + 2, T + th + 4, 2, 3, '#a0a0a0');
    for (let k = 0; k < 3; k++) BP(L + 2, T + th + fh - 4 + k, w - 4, 1, k % 2 ? '#2a3430' : '#56665a'); }],
  evidence: [12, 4, 6, '#8a8e94', '#6a6e74', (x, L, T, w, th, fh, e) => {
    if (!e) BP(L, T + 1, w, 2, '#e0c040'); BP(L + 1, T + th + 2, w - 2, 1, '#e0c040'); BP(x - 2, T + th + 3, 4, 2, '#f0ece0'); }],
  locker:   [8, 2, 14, '#6a7a8e', '#4e5c6e', (x, L, T, w, th, fh) => {
    for (let k = 0; k < 3; k++) BP(L + 2, T + th + 2 + k * 2, w - 4, 1, '#2e3846'); BP(L + w - 3, T + th + 8, 1, 3, '#d0d0d0'); }],
  wcrate:   [14, 5, 8, '#a8844e', '#7e5e34', (x, L, T, w, th, fh, e) => {
    if (!e) for (let k = 3; k < w; k += 4) BP(L + k, T + 1, 1, th - 1, '#8c6a3c');
    BP(L, T + th + 3, w, 1, '#5e4222'); BP(L + 1, T + th, 1, fh, '#5e4222'); BP(L + w - 2, T + th, 1, fh, '#5e4222');
    BP(L + 4, T + th + 5, 6, 2, '#2a2218'); }],
};
// 第 137 項：從前面打開的容器（搜空之後的樣子）
//   櫃子：兩扇門往左右打開；冰箱：一扇門往右邊打開、裡面亮著冷光；檔案櫃：一個抽屜往前拉出來；保險箱：厚門往左邊打開
const OPEN_SIDE = {
  gunlocker: (x, L, T, w, th, fh, top, front) => {
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#101410'); for (const r of [4, 9]) BP(L + 1, T + th + r, w - 2, 1, '#2a3430');
    BP(L - 4, T + th, 4, fh, front); BP(L - 4, T + th, 1, fh, shade(front, .2));
  },
  locker: (x, L, T, w, th, fh, top, front) => {
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#121418'); BP(L + 1, T + th + 3, w - 2, 1, '#3a4250');
    BP(L + w, T + th, 4, fh, front); BP(L + w + 3, T + th, 1, fh, shade(front, -.2));
  },
  cabinet:(x, L, T, w, th, fh, top, front) => {
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#16120e'); for (const r of [4, 8]) BP(L + 1, T + th + r, w - 2, 1, '#3a342c');   // 空空的層板
    BP(L - 4, T + th, 4, fh, front); BP(L - 4, T + th, 1, fh, shade(front, .2)); BP(L - 2, T + th + 5, 1, 3, '#d0d0d0');   // 左門
    BP(L + w, T + th, 4, fh, front); BP(L + w + 3, T + th, 1, fh, shade(front, .2)); BP(L + w + 1, T + th + 5, 1, 3, '#d0d0d0');   // 右門
  },
  fridge: (x, L, T, w, th, fh, top, front) => {
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#b8d8e8'); BP(L + 1, T + th + 1, w - 2, 2, '#e8f8ff');            // 裡面亮著冷光
    for (const r of [5, 9]) BP(L + 1, T + th + r, w - 2, 1, '#8aa8b8');                                       // 空的層架
    BP(L + w, T + th, 5, fh, front); BP(L + w + 4, T + th, 1, fh, shade(front, -.2)); BP(L + w + 1, T + th + 4, 1, 4, '#888c90');   // 往右打開的門
  },
  filing: (x, L, T, w, th, fh, top, front) => {
    for (let k = 0; k < 3; k++) BP(L + 1, T + th + 1 + k * 4, w - 2, 1, '#4a5058');
    BP(L, T + th + fh, w, 3, '#16120e'); BP(L, T + th + fh + 3, w, 3, front); BP(x - 1, T + th + fh + 4, 2, 1, '#e0e0e0');   // 拉出來的抽屜（空的）
    BP(L - 1, T + th + fh, 1, 6, '#0c0a08'); BP(L + w, T + th + fh, 1, 6, '#0c0a08');
  },
  safe: (x, L, T, w, th, fh, top, front) => {
    BP(L + 1, T + th + 1, w - 2, fh - 2, '#141416'); BP(L + 2, T + th + fh - 3, w - 4, 1, '#2a2a2c');
    BP(L - 5, T + th, 5, fh, '#48484a'); BP(L - 5, T + th, 1, fh, '#6a6a6c'); BP(L - 3, T + th + 3, 2, 2, '#c9a040');   // 往左打開的厚門＋轉盤
  },
};
// 倒在地上的櫃子（第 137 項）：橫躺的長方體——朝上的那一面（原本的側面）、朝南的厚度、影子；倒的那一頭看得到門把、抽屜；旁邊散落紙張和碎屑
// 搜空了：門往上翻開（看得到空空的裡面）
const FALLEN_COL = { cabinet: ['#56657a', '#3d4858'], filing: ['#6a7078', '#4a5058'], fridge: ['#e0e4e6', '#a8acae'] };
function drawFallen(c, x, y) {
  const [body, line] = FALLEN_COL[c.kind], d = c.fallDir, empty = c.opened && c.items.length === 0;
  const L = x - 8, T = y - 5, w = 16;
  BP(L + 2, y + 3, w, 2, 'rgba(0,0,0,.35)');                                        // 影子
  BP(L - 1, T - 1, w + 2, 10, '#4a4a50');                                           // 外框（第 168 項：深灰色描邊）
  BP(L, T, w, 5, shade(body, .1)); BP(L, T, w, 1, shade(body, .3));                   // 朝上的那一面（原本的側面）
  BP(L, T + 5, w, 3, shade(body, -.25));                                            // 朝南的厚度
  const door = d > 0 ? L + w - 5 : L;                                               // 門那一頭（倒的方向）
  if (empty) { BP(L + 1, T + 1, w - 2, 3, '#16120e'); BP(L + 1, T - 4, w - 2, 4, body); BP(L + 1, T - 4, w - 2, 1, shade(body, .3)); BP(L + 1, T - 1, w - 2, 1, '#0c0a08'); }   // 門往上翻開
  else { BP(door, T, 5, 5, line); BP(door + 2, T + 2, 1, 1, '#d0d0d0'); BP(L + (d > 0 ? 2 : w - 4), T + 1, 1, 3, line); }   // 門把、抽屜縫
  BP(x + d * 10, y + 2, 3, 2, '#e8e4d8'); BP(x + d * 12, y, 2, 2, '#d8d0c0'); BP(x + d * 8, y + 4, 1, 1, '#8a8070'); BP(x - d * 9, y + 3, 2, 1, '#8a8070');   // 散落的紙張、碎屑
}
function drawContainer(c, hi) {
  let x = Math.round(c.x), y = Math.round(c.y);
  if (c.kind === 'cargo') {                                    // 貨車的貨櫃：看起來就是貨車打開的後門（不另外畫箱子），靠近時閃黃框
    if (hi && (performance.now() / 250 | 0) % 2) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1; ctx.strokeRect(x - 8.5, y - 10.5, 17, 16); }
    return;
  }
  if (c.wall) { x += c.wall[0] * 3; y += c.wall[1] > 0 ? 3 : 0; }   // 靠牆：往牆那邊貼過去
  const empty = c.opened && c.items.length === 0;
  // 第 120 項：有立體感的箱子（頂面亮、正面暗、腳下影子）；搜空的箱子蓋子打開、顏色淡一點
  const S = BOX3D[c.kind];
  if (S && !c.fallen) {
    const [w, th, fh, top, front] = S, h = th + fh, L = x - (w >> 1), T = y + 4 - h;
    ctx.globalAlpha = empty ? .6 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(L + 1, y + 4, w, 2);                       // 影子
    ctx.fillStyle = '#4a4a50'; ctx.fillRect(L - 1, T - 1, w + 2, h + 2);                     // 外框：第 168 項，容器可以穿過 → 深灰色描邊
    const sideOpen = empty && OPEN_SIDE[c.kind];                                             // 第 137 項：櫃子、冰箱、檔案櫃、保險箱是從前面開的
    ctx.fillStyle = front; ctx.fillRect(L, T + th, w, fh);                                   // 正面
    ctx.fillStyle = empty && !sideOpen ? '#16120e' : top; ctx.fillRect(L, T, w, th);         // 頂面（從上面開的箱子搜空了＝看得到暗暗的裡面）
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(L, T, w, 1);                       // 頂面邊緣的反光
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(L, T + th, w, 1);                        // 頂面和正面的交界
    if (sideOpen) OPEN_SIDE[c.kind](x, L, T, w, th, fh, top, front);                         // 門往左右打開／抽屜拉出來
    else S[5](x, L, T, w, th, fh, empty);                                                     // 每種箱子自己的細節
    if (empty && !sideOpen && th > 2) { ctx.fillStyle = shade(top, -.1); ctx.fillRect(L, T - 3, w, 3); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(L, T - 1, w, 1); }   // 掀開的蓋子
    ctx.globalAlpha = 1;
    if (hi && (performance.now() / 250 | 0) % 2) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1; ctx.strokeRect(L - 2.5, T - (empty ? 5.5 : 2.5), w + 5, h + (empty ? 8 : 5)); }
    return;
  }
  ctx.globalAlpha = empty ? .45 : 1;
  if (c.fallen) drawFallen(c, x, y);
  else if (c.kind === 'crate') { ctx.fillStyle = '#2a1c10'; ctx.fillRect(x - 6, y - 6, 12, 10); ctx.fillStyle = '#8a6236'; ctx.fillRect(x - 5, y - 5, 10, 8); ctx.fillStyle = '#6b4826'; ctx.fillRect(x - 5, y - 2, 10, 1); ctx.fillRect(x - 1, y - 5, 2, 8); }
  else if (c.kind === 'cabinet') { ctx.fillStyle = '#1a1f26'; ctx.fillRect(x - 5, y - 9, 10, 13); ctx.fillStyle = '#56657a'; ctx.fillRect(x - 4, y - 8, 8, 11); ctx.fillStyle = '#3d4858'; ctx.fillRect(x - 4, y - 3, 8, 1); ctx.fillStyle = '#c9c9c9'; ctx.fillRect(x + 2, y - 6, 1, 2); ctx.fillRect(x + 2, y - 1, 1, 2); }
  else if (c.kind === 'safe') { ctx.fillStyle = '#111'; ctx.fillRect(x - 6, y - 7, 12, 11); ctx.fillStyle = '#4a4a4a'; ctx.fillRect(x - 5, y - 6, 10, 9); ctx.fillStyle = '#e0b040'; ctx.fillRect(x - 1, y - 3, 2, 2); }
  else if (c.kind === 'body') drawTippedBin(c, x, y, empty);   // 第 251 項：浣熊的掉落物＝翻倒的垃圾桶
  else if (c.kind === 'shelf') { ctx.fillStyle = '#2a1c10'; ctx.fillRect(x - 5, y - 5, 10, 8); ctx.fillStyle = '#b08a50'; ctx.fillRect(x - 4, y - 4, 8, 6); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 4, y - 2, 8, 1); }
  else if (c.kind === 'register') { ctx.fillStyle = '#111'; ctx.fillRect(x - 5, y - 6, 10, 9); ctx.fillStyle = '#3a3f44'; ctx.fillRect(x - 4, y - 5, 8, 7); ctx.fillStyle = '#e0c050'; ctx.fillRect(x - 3, y - 1, 6, 2); }
  else if (c.kind === 'desk') { ctx.fillStyle = '#2a1c10'; ctx.fillRect(x - 5, y - 4, 10, 7); ctx.fillStyle = '#7f6242'; ctx.fillRect(x - 4, y - 3, 8, 5); ctx.fillStyle = '#c9c9c9'; ctx.fillRect(x - 1, y - 1, 2, 1); }
  else if (c.kind === 'filing') { ctx.fillStyle = '#111'; ctx.fillRect(x - 5, y - 10, 10, 14); ctx.fillStyle = '#6a7078'; ctx.fillRect(x - 4, y - 9, 8, 12); ctx.fillStyle = '#4a5058'; ctx.fillRect(x - 4, y - 5, 8, 1); ctx.fillRect(x - 4, y - 1, 8, 1); ctx.fillStyle = '#ddd'; ctx.fillRect(x - 1, y - 8, 2, 1); ctx.fillRect(x - 1, y - 4, 2, 1); ctx.fillRect(x - 1, y, 2, 1); }
  else if (c.kind === 'fridge') { ctx.fillStyle = '#111'; ctx.fillRect(x - 5, y - 11, 10, 15); ctx.fillStyle = '#e0e4e6'; ctx.fillRect(x - 4, y - 10, 8, 13); ctx.fillStyle = '#a8acae'; ctx.fillRect(x - 4, y - 4, 8, 1); ctx.fillRect(x + 2, y - 8, 1, 3); }
  else if (c.kind === 'milcrate') {   // 軍用物資箱：深綠色、黃色斜紋、比木箱大
    ctx.fillStyle = '#0c120a'; ctx.fillRect(x - 8, y - 7, 16, 12); ctx.fillStyle = '#3e5232'; ctx.fillRect(x - 7, y - 6, 14, 10);
    ctx.fillStyle = '#2e3e26'; ctx.fillRect(x - 7, y - 2, 14, 1);
    ctx.fillStyle = '#e0c040'; for (let k = 0; k < 4; k++) ctx.fillRect(x - 6 + k * 4, y + 1, 2, 2);
    ctx.fillStyle = '#c9c9c9'; ctx.fillRect(x - 1, y - 4, 2, 2);
  }
  else if (c.kind === 'supply') { ctx.fillStyle = '#121a10'; ctx.fillRect(x - 7, y - 6, 14, 10); ctx.fillStyle = '#4a6a3a'; ctx.fillRect(x - 6, y - 5, 12, 8); ctx.fillStyle = '#e8e0c0'; ctx.fillRect(x - 1, y - 4, 2, 6); ctx.fillRect(x - 3, y - 2, 6, 2); }
  else { ctx.fillStyle = '#3b3a2a'; ctx.fillRect(x - 4, y - 4, 8, 7); ctx.fillStyle = '#6d6a48'; ctx.fillRect(x - 3, y - 3, 6, 5); }
  ctx.globalAlpha = 1;
  if (hi && (performance.now() / 250 | 0) % 2) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1;
    if (c.kind === 'body') { const s = c.big ? 1.3 : 1; ctx.strokeRect(Math.round(x - 14 * s) - .5, Math.round(y - 8 * s) - .5, Math.round(28 * s) + 1, Math.round(13 * s) + 1); }   // 垃圾桶躺著，比較寬
    else ctx.strokeRect(x - 8.5, y - 10.5, 17, 16);
  }
}
// 翻倒的垃圾桶（第 251 項：浣熊死掉後留下的掉落物）：綠色圓筒垃圾桶橫躺在地上，開口那邊灑出垃圾（紙團、鋁罐、香蕉皮），蓋子滾到另一邊
// c.dir：開口朝右（1）或朝左（-1）；c.big：重裝浣熊的比較大；搜空了垃圾就不見了（只剩空桶）
function drawTippedBin(c, x, y, empty) {
  const f = c.dir || 1, s = c.big ? 1.3 : 1;
  if (s !== 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y); }
  const P = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(f > 0 ? x + dx : x - dx - w, y + dy, w, h); };   // 朝左時左右翻過來畫
  P(-12, 3, 25, 2, 'rgba(0,0,0,.3)');                                            // 影子
  P(-13, -2, 4, 5, '#1e2e1e'); P(-12, -1, 2, 3, '#4a6a4a'); P(-12, -1, 2, 1, '#6a8a6a');   // 滾到後面的蓋子（側面）
  P(-8, -5, 14, 9, '#1e2e1e');                                                   // 桶身外框
  P(-7, -4, 12, 7, '#3a5a3a'); P(-7, -4, 12, 1, '#4e7a4e');                      // 桶身＋上面的亮邊
  P(-4, -4, 1, 7, '#2e4a2e'); P(-1, -4, 1, 7, '#2e4a2e'); P(-7, 2, 12, 1, '#2e4a2e');   // 桶身的凹槽、底下比較暗
  P(-8, -4, 1, 7, '#2e4a2e');                                                    // 桶底
  P(4, -6, 3, 11, '#1e2e1e'); P(5, -5, 2, 9, '#4a6a4a'); P(5, -5, 2, 1, '#6a8a6a');   // 開口的邊緣
  P(5, -4, 1, 7, '#141414');                                                     // 桶子裡面（暗暗的）
  if (!empty) {                                                                  // 灑出來的垃圾
    P(7, 0, 5, 2, '#4a4030');                                                    // 地上的髒汙
    P(8, -2, 3, 2, '#e8e4d8'); P(8, -2, 1, 1, '#ffffff');                        // 紙團
    P(11, 1, 2, 2, '#c8c0a8');                                                   // 揉爛的紙
    P(9, 2, 2, 2, '#c83a2a'); P(9, 2, 1, 1, '#d8d8d8');                          // 鋁罐
    P(12, -2, 3, 1, '#e8d040'); P(14, -1, 1, 1, '#6a5a10');                      // 香蕉皮
  }
  if (s !== 1) ctx.restore();
}

// ---- 視野（像 Among Us）----
// 從角色往四周射出很多條「光線」，碰到牆或樹就停。光線照到的範圍是亮的，其他地方是暗的。
// 黑暗畫在另一張「高解析度」的畫布（#fog）上，疊在遊戲畫面上面，所以邊緣是平滑的，不會一格一格。
// 看得到的最遠距離：平常 250；右鍵瞄準時依槍械看得更遠（視角同時變窄，見下面的 SIGHT）
const VIEW_BASE = 200;                                       // 可視距離（原本 250，縮短 20%；射程不受影響）
// ---- 日夜：整個世界共用一個時鐘（save.clock＝一天裡的第幾分鐘，0～1440）----
// 一天＝現實 24 分鐘：現實 1 秒＝遊戲 1 分鐘。待在藏身處、出擊時都在走，存檔會記住
// 時段：清晨 05-07、上午 07-12、下午 12-17、黃昏 17-19、晚上 19-24、半夜 00-05
const clockH = () => (save && save.clock != null ? save.clock : 480) / 60;   // 現在幾點（小數）
const PERIODS = [[5, '清晨', '🌅'], [7, '上午', '☀️'], [12, '下午', '🌤️'], [17, '黃昏', '🌇'], [19, '晚上', '🌙'], [24, '半夜', '🌑']];
function periodAt(h) { h = ((h % 24) + 24) % 24; if (h < 5) return PERIODS[5]; let p = PERIODS[0]; for (const q of PERIODS.slice(0, 5)) if (h >= q[0]) p = q; return p; }
const clockText = min => { const m = Math.floor(((min % 1440) + 1440) % 1440), p = periodAt(m / 60); return `${p[2]} ${p[1]} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// 只有晚上、半夜會變暗、視野變短：18:30 開始暗下來、19:30 全暗；04:30 開始亮、05:30 恢復
const nightK = () => { const h = clockH(); return h >= 19.5 || h < 4.5 ? 1 : h >= 18.5 ? h - 18.5 : h < 5.5 ? 1 - (h - 4.5) : 0; };
const midnightK = () => { const h = clockH(); return h < 4.5 ? 1 : h >= 23 ? h - 23 : h < 5.5 ? 1 - (h - 4.5) : 0; };   // 半夜更暗一點
const duskK = () => clamp(1 - Math.abs(clockH() - 18) / 1.2, 0, 1);        // 黃昏：畫面泛黃（18 點最明顯）
const dawnK = () => clamp(1 - Math.abs(clockH() - 6) / 1.2, 0, 1);         // 清晨：畫面泛藍白（6 點最明顯）
// 路燈是不是被車撞倒了（倒下的不會亮）
const lampBroken = l => { const tx = Math.floor(l.x / TILE), ty = Math.floor(l.y / TILE); return M.t[ty * M.w + tx] === T_CAR || M.t[(ty - 1) * M.w + tx] === T_CAR; };
// ---- 第 155 項：晚上路燈的亮度（0＝不亮、1＝全亮）----
// off：壞了不會亮；faulty（故障，第 192 項）：大部分時間亮著，常常一閃一閃、偶爾整個暗掉一下，還會噴電火花、亮度跳一下
// （flicker 只剩警察局地下室的日光燈在用）
function lampLevel(l) {
  if (lampBroken(l) || l.mode === 'off') return 0;
  if (l.mode === 'faulty' && l.zap > 0) return .6 + Math.random() * .5;   // 噴電光的那一下：亮度跳動
  if (l.mode === 'flicker' || l.mode === 'faulty') {
    const t = performance.now() / 1000 + l.seed;
    if ((t % 5.3) < .7) return Math.sin(t * 40) > .2 ? .8 : 0;       // 每 5 秒左右：快速亂閃一陣
    if (Math.sin(t * 2.1) * Math.sin(t * 3.7 + 1) > .82) return 0;    // 偶爾整個暗掉一下
    return .85 + Math.sin(t * 23) * .1;                                // 平常也有一點點不穩
  }
  return 1;
}
// 電火花：從燈頭往下噴、受重力落下，一下子就熄滅（每一幀更新）
const lampSparks = [];
function updateLampSparks() {
  const night = nightK() > 0;
  for (const l of M.lamps || []) {
    if (l.zap > 0) l.zap = Math.max(0, l.zap - .08);
    if ((!night && !lampQuestOn()) || l.mode !== 'faulty' || lampBroken(l)) continue;   // 第 219 項：修復路燈任務進行中，白天也會冒電光
    if (Math.abs(l.x - cam.x - VW / 2) > VW || Math.abs(l.y - cam.y - VH / 2) > VH) continue;   // 畫面外的不用算
    // 第 192 項：每次開始亂閃的那一陣一定噴一次（像短路）；平常也隨機噴（大約每 2～3 秒一次）
    const burst = ((performance.now() / 1000 + l.seed) % 5.3) < .7, burstStart = burst && !l.inBurst;
    l.inBurst = burst;
    if (burstStart || Math.random() < .007) {
      l.zap = 1; l.zs = Math.random() < .5 ? -1 : 1;
      const hx = l.x + l.zs * 7, hy = l.y - 20;
      for (let k = ri(4, 9); k > 0; k--) lampSparks.push({ x: hx + rr(-1, 1), y: hy, vx: rr(-.9, .9), vy: rr(-.8, .3), t: ri(10, 26), c: Math.random() < .6 ? '255,240,170' : '180,220,255' });
    }
  }
  for (let i = lampSparks.length - 1; i >= 0; i--) {
    const s = lampSparks[i]; s.x += s.vx; s.y += s.vy; s.vy += .08; s.t--;
    if (s.t <= 0) lampSparks.splice(i, 1);
  }
}
// 燈泡的樣子：地圖上畫的是亮的黃色燈泡；晚上不亮（或閃到暗）的那一下，每一幀把燈泡蓋成灰色
// 第 234 項：地圖上這一點有沒有被大樹的樹冠蓋住（看樹冠圖在這一點是不是不透明）；只在第一次用到時算一次
function canopyCovers(px, py) {
  for (const tr of M.trees || []) {
    const X = tr.x * TILE - 19, Y = tr.y * TILE - 38, cv = canopyImg(tr.v);
    if (px < X || py < Y || px >= X + cv.width || py >= Y + cv.height) continue;
    if (cv.getContext('2d').getImageData(Math.floor(px - X), Math.floor(py - Y), 1, 1).data[3] > 100) return true;
  }
  return false;
}
function drawLampBulbs(list = M.lamps || []) {             // list：只處理這些路燈（預設全部）
  if (!(nightK() > 0)) return;
  for (const l of list) {
    if (l.x < cam.x - 20 || l.x > cam.x + VW + 20 || l.y < cam.y - 10 || l.y - 30 > cam.y + VH || lampBroken(l)) continue;
    const lv = lampLevel(l), top = l.y - 24;
    for (const s of [-1, 1]) {
      const hx = l.x + s * 7 - 2;
      if (lv <= .3) { ctx.fillStyle = '#5a5a52'; ctx.fillRect(hx, top + 4, 4, 1); }
      else { ctx.fillStyle = `rgba(255,250,220,${.5 * lv})`; ctx.fillRect(hx - 1, top + 4, 6, 2); }   // 亮著的燈泡：再亮一點，有一點光暈
    }
  }
}
let VIEW = VIEW_BASE;
const DARK = .45;                                            // 視線外的黑暗程度（0 = 不暗，1 = 全黑）
const fogEl = $('fog'), fctx = fogEl.getContext('2d');
const lightCv = document.createElement('canvas'), lctx = lightCv.getContext('2d');   // 「看得到的範圍」的遮罩（和黑暗層一樣大）
// 光線碰到牆的「精確」距離：沿著光線一格一格跳到下一條格線（DDA 演算法），不是每幾像素檢查一次
function castRay(x, y, dx, dy, max) {
  let tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const ddx = Math.abs(TILE / dx), ddy = Math.abs(TILE / dy);
  let nx = dx > 0 ? ((tx + 1) * TILE - x) / dx : dx < 0 ? (x - tx * TILE) / -dx : Infinity;
  let ny = dy > 0 ? ((ty + 1) * TILE - y) / dy : dy < 0 ? (y - ty * TILE) / -dy : Infinity;
  while (true) {
    let d;
    if (nx < ny) { d = nx; nx += ddx; tx += sx; } else { d = ny; ny += ddy; ty += sy; }
    if (d >= max) return max;
    if (solidSight(tileT(tx, ty))) return d;                // 看所在樓層（二樓：窗戶、外面都看得穿）
  }
}
// 視線範圍（世界座標）：前方扇形射很多條光線、背後只留身邊一個小圓；碰到牆就停
// 黑暗層和屋頂（從門口看進去）共用同一個形狀，每一幀算一次
function visionPoly(p) {
  const ray = (a, max) => { const dx = Math.cos(a), dy = Math.sin(a), d = Math.min(max, castRay(p.x, p.y, dx, dy, max) + 4);   // 多照進牆裡一點，牆面才看得到
                            return [p.x + dx * d, p.y + dy * d]; };
  const fan = [p.x, p.y], near = [];                                  // fan：前方扇形（從角色出發）；near：身邊一圈
  // 光線用「固定的世界角度」（每 0.5 度一條），不跟著滑鼠一起轉：只移動滑鼠時，屋內看得到的形狀不會一直抖；
  // 只有扇形最左、最右兩條邊跟著滑鼠走
  const a0 = p.aim - FOV_HALF, a1 = p.aim + FOV_HALF, STEP = Math.PI / 360;
  fan.push(...ray(a0, VIEW));
  for (let k = Math.floor(a0 / STEP) + 1; k * STEP < a1; k++) fan.push(...ray(k * STEP, VIEW));
  fan.push(...ray(a1, VIEW));
  for (let i = 0; i < 120; i++) near.push(...ray(i / 120 * Math.PI * 2, NEAR_R + 20));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;   // 外框（快速判斷碰不碰得到某棟房子）
  for (const a of [fan, near]) for (let i = 0; i < a.length; i += 2) {
    minX = Math.min(minX, a[i]); maxX = Math.max(maxX, a[i]); minY = Math.min(minY, a[i + 1]); maxY = Math.max(maxY, a[i + 1]);
  }
  return { fan, near, minX, minY, maxX, maxY };
}
function drawFog(p, cx, cy, vis, roofMask) {
  // 依照畫面實際大小決定黑暗層的解析度
  const S = Math.max(1, fogEl.clientWidth * (window.devicePixelRatio || 1) / VW);
  const Wp = Math.round(VW * S), Hp = Math.round(VH * S);
  if (fogEl.width !== Wp || fogEl.height !== Hp) { fogEl.width = Wp; fogEl.height = Hp; }
  // 只看得到前方的扇形；背後只留角色身邊一個小圓（換成畫面座標）
  const sx = p.x - cx, sy = p.y - cy;
  const toScreen = a => a.map((v, i) => i % 2 ? v - cy : v - cx);
  const pts = toScreen(vis.fan), near = toScreen(vis.near);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.globalCompositeOperation = 'source-over'; fctx.filter = 'none';
  fctx.clearRect(0, 0, Wp, Hp);
  const nk = nightK();                                                  // 晚上：視線外更暗、偏藍
  const base = !!(p.fl && p.fl.basement);                               // 第 157 項：地下室——沒有日光，比晚上還暗，只有手電筒範圍和日光燈下看得到
  // 第 165 項：地下室的黑暗和「地面的晚上」一樣（不再用特別的 0.96）→ 身邊小圓的邊緣在每個場景看起來都一樣
  const nkD = base ? 1 : nk, mkD = midnightK();
  fctx.fillStyle = `rgba(${4 - nkD * 2},${4 + nkD * 2},${8 + nkD * 18},${DARK + nkD * .35 + mkD * .1})`; fctx.fillRect(0, 0, Wp, Hp);   // 先整個塗暗（晚上更暗、半夜再暗一點）
  // 「看得到的範圍」先畫到另一張遮罩上：視線扇形＋身邊小圓＋亮的屋頂，用「相加」的方式合在一起（第 118 項）
  // （以前是分開各挖一次黑暗：兩個半透明的邊緣疊在一起會變成「相乘」，交界留下 25% 的黑暗 → 一條黑線）
  if (lightCv.width !== Wp || lightCv.height !== Hp) { lightCv.width = Wp; lightCv.height = Hp; }
  lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.filter = 'none'; lctx.clearRect(0, 0, Wp, Hp);
  lctx.setTransform(S, 0, 0, S, 0, 0);                                  // 之後用遊戲座標畫，自動放大
  lctx.globalCompositeOperation = 'lighter';                            // 相加：兩邊的半透明加起來剛好補滿
  const poly = (arr, grad) => {                                         // 用漸層填滿一個多邊形
    lctx.fillStyle = grad; lctx.beginPath(); lctx.moveTo(arr[0], arr[1]);
    for (let i = 2; i < arr.length; i += 2) lctx.lineTo(arr[i], arr[i + 1]);
    lctx.closePath(); lctx.fill();
  };
  lctx.filter = `blur(${(1.2 * S).toFixed(1)}px)`;                     // 邊緣稍微柔化
  const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, VIEW);         // 前方：越遠越暗（第 165 項：地下室也一樣，不再縮短）
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.6, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  poly(pts, g);
  // 身邊一圈（第 154 項）：從 24 開始慢慢淡出、到 60 才完全消失（中間用平滑的曲線，看不出一圈邊）；靠牆的邊也模糊得多一點
  lctx.filter = `blur(${(3 * S).toFixed(1)}px)`;
  const gn = lctx.createRadialGradient(sx, sy, NEAR_R - 16, sx, sy, NEAR_R + 20);
  for (const [s, a] of [[0, 1], [.2, .93], [.4, .74], [.6, .46], [.8, .18], [1, 0]]) gn.addColorStop(s, `rgba(0,0,0,${a})`);
  poly(near, gn);
  lctx.filter = 'none';
  if (roofMask) lctx.drawImage(roofMask, 0, 0);                         // 看得到的屋頂（照屋頂的形狀，邊緣平滑）
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.globalCompositeOperation = 'destination-out';                    // 用合好的遮罩一次「挖掉」黑暗
  fctx.drawImage(lightCv, 0, 0);
  fctx.setTransform(S, 0, 0, S, 0, 0);                                  // 之後用遊戲座標畫，自動放大
  if (base) for (const l of p.fl.lights || []) {                        // 地下室的日光燈：燈下一圈被照亮（壞的不亮、閃爍的一閃一閃）
    const lx = l.x - cx, ly = l.y - cy; if (lx < -60 || ly < -60 || lx > VW + 60 || ly > VH + 60) continue;
    const lv = lampLevel(l); if (lv <= 0) continue;
    const lg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 50);
    lg.addColorStop(0, `rgba(0,0,0,${.8 * lv})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = lg; fctx.fillRect(lx - 50, ly - 50, 100, 100);
  }
  if (nk > 0 && !base) for (const l of M.workLights || []) {            // 第 173 項：檢查哨的工地照明燈——比路燈更亮、照得更大一圈
    const lx = l.x - cx, ly = l.y - cy; if (lx < -80 || ly < -80 || lx > VW + 80 || ly > VH + 80) continue;
    const lg = fctx.createRadialGradient(lx, ly - 6, 0, lx, ly - 6, 64);
    lg.addColorStop(0, `rgba(0,0,0,${.85 * nk})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = lg; fctx.fillRect(lx - 64, ly - 70, 128, 128);
  }
  if (nk > 0 && !base) for (const l of M.lamps || []) {                 // 晚上的路燈：燈下一圈被照亮（黑暗挖掉一部分）
    const lx = l.x - cx, ly = l.y - cy; if (lx < -60 || ly < -60 || lx > VW + 60 || ly > VH + 60) continue;
    const lv = lampLevel(l); if (lv <= 0) continue;                     // 不亮、倒掉、閃爍到暗的那一下：不照亮
    const lg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
    lg.addColorStop(0, `rgba(0,0,0,${.75 * nk * lv})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = lg; fctx.fillRect(lx - 46, ly - 46, 92, 92);
  }
  // 第 138 項：撤離點的綠光也會把黑暗照亮（白天、晚上都亮；跟著信號燈一閃一閃，暗的時候比較淡）
  const exOn = (performance.now() / 1000 * 2.2 | 0) % 2 === 0;
  for (const x of base ? [] : M.extracts || []) {
    if (x.hatch) continue;
    const lx = x.x - cx, ly = x.y - cy; if (lx < -60 || ly < -60 || lx > VW + 60 || ly > VH + 60) continue;
    const lg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
    lg.addColorStop(0, `rgba(0,0,0,${(exOn ? .85 : .55) * (.6 + .4 * nk)})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = lg; fctx.fillRect(lx - 46, ly - 46, 92, 92);
  }
  fctx.globalAlpha = 1; fctx.globalCompositeOperation = 'source-over';
  for (const x of base ? [] : M.extracts || []) {                       // 撤離點的綠色光暈
    if (x.hatch) continue;
    const lx = x.x - cx, ly = x.y - cy; if (lx < -60 || ly < -60 || lx > VW + 60 || ly > VH + 60) continue;
    const wg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 44);
    wg.addColorStop(0, `rgba(90,255,130,${(exOn ? .26 : .13) * (.7 + .3 * nk)})`); wg.addColorStop(1, 'rgba(90,255,130,0)');
    fctx.fillStyle = wg; fctx.fillRect(lx - 44, ly - 44, 88, 88);
  }
  // 整個畫面的色調：清晨泛藍白、黃昏泛黃、晚上偏藍
  const dk = base ? 0 : duskK(), dw = base ? 0 : dawnK();
  if (base) { fctx.fillStyle = 'rgba(20,35,90,.22)'; fctx.fillRect(0, 0, VW, VH); }   // 地下室：和地面的晚上同一種藍灰色調（第 165 項）
  if (dw > 0) { fctx.fillStyle = `rgba(200,220,255,${.12 * dw})`; fctx.fillRect(0, 0, VW, VH); }
  if (dk > 0) { fctx.fillStyle = `rgba(255,190,60,${.11 * dk})`; fctx.fillRect(0, 0, VW, VH); }
  if (nk > 0 && !base) { fctx.fillStyle = `rgba(20,35,90,${.22 * nk})`; fctx.fillRect(0, 0, VW, VH); }
  if (nk > 0 && !base) for (const l of M.workLights || []) {            // 第 173 項：照明燈的白光（畫在黑暗上面，遠遠就看得到一團光）
    const lx = l.x - cx, ly = l.y - cy - 10; if (lx < -80 || ly < -80 || lx > VW + 80 || ly > VH + 80) continue;
    const wg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 60);
    wg.addColorStop(0, `rgba(255,248,215,${.3 * nk})`); wg.addColorStop(.25, `rgba(255,244,200,${.14 * nk})`); wg.addColorStop(1, 'rgba(255,240,190,0)');
    fctx.fillStyle = wg; fctx.fillRect(lx - 60, ly - 60, 120, 120);
    // 燈面本身（在黑暗裡也很亮）。第 234 項：位置對準地圖上畫的燈頭（以前低了 7 像素，看起來像兩個燈面）；
    //   燈頭被大樹的樹冠蓋住時不畫（不然會浮在樹冠上面）
    if (l.hid === undefined) l.hid = canopyCovers(l.x, l.y - 18);
    if (!l.hid) { fctx.fillStyle = `rgba(255,255,240,${.9 * nk})`; fctx.fillRect(lx - 4, ly - 9, 8, 3); }
  }
  if (nk > 0 && !base) for (const l of M.lamps || []) {                 // 路燈的暖黃光
    const lx = l.x - cx, ly = l.y - cy; if (lx < -60 || ly < -60 || lx > VW + 60 || ly > VH + 60) continue;
    const lv = lampLevel(l);
    if (lv > 0) {
      const wg = fctx.createRadialGradient(lx, ly, 0, lx, ly, 42);
      wg.addColorStop(0, `rgba(255,210,120,${.22 * nk * lv})`); wg.addColorStop(1, 'rgba(255,210,120,0)');
      fctx.fillStyle = wg; fctx.fillRect(lx - 42, ly - 42, 84, 84);
    }
    if (l.zap > 0) {                                                    // 噴電光的那一瞬間：燈頭附近一小團藍白色的光
      const zx = lx + l.zs * 7, zy = ly - 20, zg = fctx.createRadialGradient(zx, zy, 0, zx, zy, 16);
      zg.addColorStop(0, `rgba(190,220,255,${.5 * l.zap * nk})`); zg.addColorStop(1, 'rgba(190,220,255,0)');
      fctx.fillStyle = zg; fctx.fillRect(zx - 16, zy - 16, 32, 32);
    }
  }
  // 第 219 項：修復路燈任務進行中，白天噴電光時也閃一團藍白色的光（遠遠就看得到哪一盞是故障的）
  if (!base && nk < 1 && lampQuestOn()) for (const l of M.lamps || []) {
    if (!(l.zap > 0)) continue;
    const zx = l.x - cx + l.zs * 7, zy = l.y - cy - 20; if (zx < -20 || zy < -20 || zx > VW + 20 || zy > VH + 20) continue;
    const zg = fctx.createRadialGradient(zx, zy, 0, zx, zy, 14);
    zg.addColorStop(0, `rgba(210,235,255,${.75 * l.zap * (1 - nk)})`); zg.addColorStop(1, 'rgba(190,220,255,0)');
    fctx.fillStyle = zg; fctx.fillRect(zx - 14, zy - 14, 28, 28);
  }
  // 電火花畫在黑暗層上面（晚上在黑暗裡也看得到一點一點的亮光）
  if (!base) for (const s of lampSparks) { const a = Math.min(1, s.t / 10); fctx.fillStyle = `rgba(${s.c},${a})`; fctx.fillRect(s.x - cx, s.y - cy, 1, 1); }
  // 從背後被打到：畫面邊緣、被打的那個方向閃紅色
  if (R.backHit) {
    const a = R.backHit.a, hx = sx + Math.cos(a) * 400, hy = sy + Math.sin(a) * 400;
    const ex = clamp(hx, 0, VW), ey = clamp(hy, 0, VH);                  // 那個方向的螢幕邊緣
    const rg = fctx.createRadialGradient(ex, ey, 0, ex, ey, 150);
    rg.addColorStop(0, `rgba(255,30,30,${.6 * R.backHit.t})`); rg.addColorStop(1, 'rgba(255,30,30,0)');
    fctx.fillStyle = rg; fctx.fillRect(0, 0, VW, VH);
  }
}
// 視野角度：每把槍不一樣 [平常視角(度), 瞄準視角(度), 瞄準時視野距離倍率]
// 近距離的槍看得寬；遠距離的槍平常就比較窄，瞄準時像開瞄準鏡：很窄但很遠
// NEAR_R 是角色身邊一直看得到的小圓
// （第 110 項：全部 ×0.75，取到 5 度；原本空手 160、手槍 160/110…）
const SIGHT = { none: [120, 120, 1], pistol_b: [120, 90, 1.10], pistol: [120, 85, 1.15], smg: [120, 85, 1.15],
                shotgun: [130, 100, 1.05], rifle: [105, 55, 1.35] };
const NEAR_R = 40, DEG = Math.PI / 180;
let FOV_HALF = 80 * DEG;
// 每一幀往「目前的槍＋有沒有在瞄準」的目標視角、距離平滑靠過去（約 0.15 秒；切換武器時也一樣平滑）
function updateView(p, dt) {
  const w = p.weapons[p.cur], [hip, aim, far] = SIGHT[w ? w.id : 'none'] || SIGHT.none;
  const tFov = (p.ads ? aim : hip) / 2 * DEG, tView = VIEW_BASE * (p.ads ? far : 1), k = Math.min(1, dt * 14);
  if (p.fovNow == null) { p.fovNow = tFov; p.viewNow = tView; }
  p.fovNow += (tFov - p.fovNow) * k; p.viewNow += (tView - p.viewNow) * k;
  FOV_HALF = p.fovNow; VIEW = p.viewNow * (1 - .44 * nightK());   // 晚上視野距離變短（200 → 約 112）
}
// (x, y) 在不在角色前方的扇形裡（或是很近）
function inCone(p, x, y) { return Math.hypot(x - p.x, y - p.y) < NEAR_R || inFront(p, x, y); }
// 只看角度：(x, y) 在不在角色前方 160 度裡
function inFront(p, x, y) {
  let da = Math.atan2(y - p.y, x - p.x) - p.aim;
  da = Math.atan2(Math.sin(da), Math.cos(da));                          // 角度差換成 -180~180 度
  return Math.abs(da) <= FOV_HALF;
}

// ---- 屋頂的外觀（每棟只畫一次存起來，之後一格一格從這張圖貼上去）----
// 民房、小木屋：斜屋頂（中間一條屋脊；光從左上來，一邊斜面亮、一邊暗；一排排瓦片、煙囪、破掉和長青苔的瓦片）
// 超市、辦公室：平屋頂（女兒牆、碎石地、冷氣主機、通風口；超市有天窗、辦公室有樓梯間）
function shade(hex, f) {                // f > 0 變亮、f < 0 變暗（-1 ~ 1）
  const n = parseInt(hex.slice(1), 16), m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f));
  return `rgb(${m(n >> 16)},${m(n >> 8 & 255)},${m(n & 255)})`;
}
// 一棟房子「從上面看到的樣子」：上面是屋頂，最下面兩格是朝南的外牆（立面），看起來像從斜上方看到房子正面
// 只是畫法：碰撞、視線、門的位置都照房子實際佔的格子，不受影響
const FACADE = 2;                                     // 外牆幾格高（平房）
// 第 149 項：有二樓的建築外牆 3 格高（下面 2 格一樓、上面 1 格二樓）；太小的房子不畫外牆
const facadeH = b => b.h < 4 ? 0 : b.up && b.h >= 6 ? 3 : FACADE;
function makeRoof(b) {
  const W = b.w * TILE, H = b.h * TILE, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  let seed = (Math.imul(b.x + 1, 73856093) ^ Math.imul(b.y + 1, 19349663)) & 0x7fffffff;   // 同一棟每次畫出來都一樣
  const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  const fh = facadeH(b), RH = H - fh * TILE;              // 屋頂往上縮，讓出外牆的位置（太小的房子就不畫外牆）
  if (b.type === 'house') houseRoofK(b);                  // 第 229 項：民房的屋頂種類（平屋頂用 flatRoof 畫）
  (b.type === 'warehouse' ? metalRoof : b.type === 'house' && b.roofK === 3 || b.type === 'market' || b.type === 'office' || b.type === 'shop' || b.type === 'police' ? flatRoof : gableRoof)(g, { ...b, h: b.h - fh }, W, RH, rand);
  if (b.type === 'house' && b.dmg) roofWear(g, b, W, RH, rand);   // 第 232 項：屋頂跟著損壞程度（青苔、落葉、雜草；嚴重：藍色防水布）
  if (fh) { g.save(); g.translate(0, RH); drawFacade(g, b, W, fh * TILE, rand); g.restore(); }
  roofDamage(g, b, W, RH, fh * TILE, rand);                     // 第 140 項：裂縫、破洞
  return cv;
}
// 第 232 項：民房屋頂的破舊程度（b.dmg：1 破舊、2 嚴重；完好的不加東西）
// 破舊以上：一叢叢青苔、落葉、屋頂上長出的雜草；嚴重：更多，約 3 成蓋一片藍色防水布（四角用磚頭壓著）
function roofWear(g, b, W, H, rand) {
  const F = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const dmg = b.dmg; b.tarp = false;
  for (let k = (dmg === 2 ? 5 : 3) + (rand() * 3 | 0); k > 0; k--) {   // 青苔：一叢一叢，大多長在屋簷附近
    const cx = 4 + rand() * (W - 8), cy = rand() < .6 ? (rand() < .5 ? 3 + rand() * 6 : H - 4 - rand() * 6) : 4 + rand() * (H - 8), r = 3 + rand() * 4;
    for (let i = 0; i < r * r * 1.6; i++) {
      const a = rand() * 6.28, d = Math.sqrt(rand()) * r;
      F(cx + Math.cos(a) * d | 0, cy + Math.sin(a) * d * .8 | 0, 1 + (rand() < .3 ? 1 : 0), 1, rand() < .5 ? 'rgba(84,110,52,.6)' : 'rgba(112,134,62,.55)');
    }
  }
  for (let i = W * H / (dmg === 2 ? 70 : 110) | 0; i > 0; i--)       // 落葉：褐色、橘色的小點
    F(rand() * W | 0, rand() * H | 0, 1 + (rand() < .4 ? 1 : 0), 1, ['#8a5a2a', '#a8702e', '#6a4a24', '#9a8a3a'][rand() * 4 | 0]);
  for (let k = dmg === 2 ? 4 : 2; k > 0; k--) {                      // 雜草：屋頂縫裡長出來的一小撮
    const x = 4 + rand() * (W - 8) | 0, y = 4 + rand() * (H - 8) | 0;
    for (let i = 0; i < 4; i++) F(x + i - 1, y - (i % 2 ? 3 : 2), 1, i % 2 ? 3 : 2, i % 2 ? '#6a8a3a' : '#4a6a2a');
  }
  if (dmg < 2) return;
  if (rand() < .3) {                                                 // 藍色防水布（約 3 成）：蓋住一塊屋頂（有皺摺），四角壓著磚頭
    const tw = Math.min(W - 10, 26 + rand() * 18 | 0), th = Math.min(H - 8, 18 + rand() * 12 | 0);
    const tx = 5 + rand() * (W - tw - 10) | 0, ty = 4 + rand() * (H - th - 8) | 0;
    b.tarp = true;                                                   // 有防水布的屋頂不再挖破洞（防水布就是蓋破洞用的）
    F(tx + 2, ty + 2, tw, th, 'rgba(0,0,0,.3)');
    F(tx, ty, tw, th, '#2f6aa8');
    for (let x = tx + 3; x < tx + tw - 1; x += 5 + (rand() * 4 | 0)) { F(x, ty, 1, th, '#4a86c4'); F(x + 1, ty, 1, th, '#24548a'); }   // 皺摺
    F(tx, ty, tw, 1, '#5a96d4'); F(tx, ty + th - 1, tw, 1, '#1e4a7a');
    if (rand() < .5) {                                               // 一角被風掀起：翻過來的三角形（淺一點）
      g.fillStyle = '#6aa4dc'; g.beginPath(); g.moveTo(tx + tw, ty + th - 7); g.lineTo(tx + tw - 7, ty + th); g.lineTo(tx + tw - 8, ty + th - 8); g.closePath(); g.fill();
    }
    for (const [x, y] of [[tx - 1, ty - 1], [tx + tw - 4, ty - 1], [tx - 1, ty + th - 3], [tx + tw - 4, ty + th - 3]])   // 壓著的磚頭
      if (rand() < .85) { F(x + 1, y + 1, 5, 4, 'rgba(0,0,0,.35)'); F(x, y, 5, 4, '#8a5a44'); F(x, y, 5, 1, '#a8735a'); }
  }
}
// ---- 外牆、屋頂的裂縫和破洞（第 140 項）----
// 裂縫：屋頂、外牆上幾條彎彎曲曲的細裂痕，外牆偶爾掉了幾塊磚；
// 破洞（約 15% 的建築有 1 個）：屋頂一塊不規則的洞（邊緣有斷掉的木樑／鋼筋、碎瓦片），或外牆上面那一格的一個洞
// 洞就是把屋頂圖挖成透明 → 看得到下面那一層（平房是一樓；有二樓的建築，屋頂破洞裡畫二樓的地板，見 buildRoof）
// 只是看得到：不能從洞走進去、子彈一樣被牆擋住；洞裡一樣照黑暗規則
function roofDamage(g, b, W, RH, FH, rand) {
  // 第 150 項：外牆的裂痕、掉磚避開窗戶和門（碰到窗框、門框就停）；裂痕大多從窗角、門角往外裂
  const holes = (b.fRects || []).map(([x, y, w, h]) => [x, y + RH, w, h]);
  const onHole = (x, y) => holes.some(([hx, hy, hw, hh]) => x >= hx && x < hx + hw && y >= hy && y < hy + hh);
  const crack = (x, y, len, ymin, ymax, col, a = rand() * 6.28) => {
    for (let k = 0; k < len; k++) { a += (rand() - .5) * .9; x += Math.cos(a); y += Math.sin(a); if (x < 1 || x > W - 2 || y < ymin || y > ymax || onHole(x, y)) return; g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); }
  };
  for (let k = 2 + (rand() * 4 | 0); k > 0; k--) crack(4 + rand() * (W - 8), 4 + rand() * (RH - 8), 8 + rand() * 18, 2, RH - 2, 'rgba(10,8,6,.55)');   // 屋頂裂縫
  if (FH) {
    for (let k = 1 + (rand() * 3 | 0); k > 0; k--) {
      if (holes.length && rand() < .75) {                          // 從窗角／門角往外裂
        const [hx, hy, hw, hh] = holes[rand() * holes.length | 0], cx = rand() < .5 ? hx - 1 : hx + hw, cy = rand() < .5 ? hy - 1 : hy + hh;
        crack(cx, cy, 6 + rand() * 12, RH + 2, RH + FH - 2, 'rgba(10,8,6,.6)', Math.atan2(cy - (hy + hh / 2), cx - (hx + hw / 2)) + (rand() - .5) * .8);
      } else crack(4 + rand() * (W - 8), RH + 3 + rand() * (FH - 6), 6 + rand() * 14, RH + 2, RH + FH - 2, 'rgba(10,8,6,.6)');
    }
    for (let k = rand() * 3 | 0; k > 0; k--) {                      // 掉了幾塊磚（不掉在窗戶、門上）
      const x = 4 + rand() * (W - 12) | 0, y = RH + 4 + rand() * (FH - 10) | 0;
      if (onHole(x, y) || onHole(x + 5, y + 1)) continue;
      g.fillStyle = 'rgba(30,24,18,.55)'; g.fillRect(x, y, 3 + (rand() * 3 | 0), 2);
    }
  }
  // 第 148 項：外牆不再有破洞，只有屋頂會破；洞口有厚度（斷面）、碎瓦／鋼筋／木頭碎片、洞下面一小堆掉下來的碎片
  const holeP = b.type === 'house' ? [.05, .15, .4][b.dmg || 0] : .15;   // 第 232 項：民房越破，屋頂越容易有破洞（完好 5%、破舊 15%、嚴重 40%）
  if (rand() >= holeP || b.w < 5 || b.h < 5 || b.tarp) return;
  const flat = b.type === 'house' && b.roofK === 3 || b.type === 'market' || b.type === 'office' || b.type === 'shop' || b.type === 'warehouse' || b.type === 'police';
  const cx = (1.5 + rand() * (b.w - 3)) * TILE, cy = (1.6 + rand() * Math.max(.1, b.h - FH / TILE - 3.2)) * TILE;
  const rx = (1 + rand() * .5) * TILE, ry = rx * (.75 + rand() * .3);
  const N = 18, pts = []; for (let k = 0; k < N; k++) { const a = k / N * 6.283, j = .62 + rand() * .5; pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]); }   // 不規則的鋸齒狀邊緣
  b.hole = { roof: true, pts };
  const path = (P, oy = 0) => { g.beginPath(); g.moveTo(P[0][0], P[0][1] + oy); for (const p of P) g.lineTo(p[0], p[1] + oy); g.closePath(); };
  g.save(); g.globalCompositeOperation = 'destination-out'; path(pts); g.fill(); g.restore();   // 挖出洞（看得到下面那一層）
  // 斷面（厚度）：洞口北邊那一圈往下（往洞裡）畫一條暗暗的切口，像從斜上方看到屋頂的厚度
  g.save(); path(pts); g.clip();
  const dep = flat ? 5 : 4;
  for (let k = 0; k < N; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % N];
    if (y0 + y1 > 2 * cy) continue;                                // 只有北半圈看得到切口
    g.fillStyle = flat ? '#6a6a66' : '#5a3e24'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x1, y1 + dep); g.lineTo(x0, y0 + dep); g.closePath(); g.fill();
    g.fillStyle = flat ? '#8a8a86' : shade(b.col, -.3); g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, 1);   // 最上面一層（瓦片／防水層）
  }
  // 洞下面（地板上）一小堆掉下來的碎片
  for (let k = 0; k < 14; k++) {
    const a = rand() * 6.28, r = rand() * .55;
    g.fillStyle = [flat ? '#8a8a86' : shade(b.col, -.1), flat ? '#6a6a66' : '#6a4a2a', '#4a4a48'][rand() * 3 | 0];
    g.fillRect(cx + Math.cos(a) * rx * r | 0, cy + ry * .25 + Math.sin(a) * ry * r * .5 | 0, 2 + (rand() * 2 | 0), 1 + (rand() * 2 | 0));
  }
  g.restore();
  // 洞口周圍：一圈破掉翹起來的碎瓦片（斜屋頂）／碎水泥塊（平屋頂），大小、深淺不一
  g.strokeStyle = 'rgba(16,12,8,.85)'; g.lineWidth = 1; path(pts); g.stroke();
  for (let k = 0; k < 22; k++) {
    const [px0, py0] = pts[rand() * N | 0], ox = (px0 - cx) * (.05 + rand() * .2), oy = (py0 - cy) * (.05 + rand() * .2);
    const w = 2 + (rand() * 3 | 0), h = 2 + (rand() * 2 | 0);
    g.fillStyle = '#100c08'; g.fillRect(px0 + ox - 1 | 0, py0 + oy - 1 | 0, w + 2, h + 1);
    g.fillStyle = flat ? shade('#8a8a86', (rand() - .5) * .3) : shade(b.col, (rand() - .4) * .5); g.fillRect(px0 + ox | 0, py0 + oy | 0, w, h);
  }
  if (flat) {                                                     // 平屋頂：外露的鋼筋（灰色細線從斷口伸出來，有的彎掉）
    g.strokeStyle = '#8a8e96'; g.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      const [px0, py0] = pts[(k * 5 + (rand() * 3 | 0)) % N], ln = 4 + rand() * 6, a = Math.atan2(cy - py0, cx - px0) + (rand() - .5) * .6;
      g.beginPath(); g.moveTo(px0, py0); const mx = px0 + Math.cos(a) * ln * .6, my = py0 + Math.sin(a) * ln * .6; g.lineTo(mx, my);
      g.lineTo(mx + Math.cos(a + (rand() - .5) * 1.6) * ln * .4, my + Math.sin(a + (rand() - .5) * 1.6) * ln * .4); g.stroke();
    }
  } else {                                                        // 斜屋頂：斷掉的木樑伸進洞裡、尖尖的木頭碎片
    g.strokeStyle = '#5a3e22'; g.lineWidth = 2;
    for (let k = 0; k < 2; k++) { const y = cy - ry * .45 + k * ry * .75; g.beginPath(); g.moveTo(cx - rx * .95, y + rand() * 2); g.lineTo(cx - rx * .95 + rx * (.6 + rand() * .7), y + rand() * 4 - 1); g.stroke(); }
    for (let k = 0; k < 6; k++) {
      const [px0, py0] = pts[rand() * N | 0], a = Math.atan2(cy - py0, cx - px0) + (rand() - .5) * .5, ln = 3 + rand() * 4;
      g.fillStyle = '#7a5430'; g.beginPath(); g.moveTo(px0 - 1, py0); g.lineTo(px0 + 1, py0); g.lineTo(px0 + Math.cos(a) * ln, py0 + Math.sin(a) * ln); g.closePath(); g.fill();
    }
  }
}
// 外牆（立面）：牆面材質跟著建築種類；上緣屋簷的影子、下緣牆腳；南面的窗戶畫成真正的窗戶，南面的門畫成兩格高的門洞
// 有二樓的建築：下面一格是 1F、上面一格是 2F（中間一條樓板線），各自有一排窗戶
const FACADE_LOOK = { house: ['#8a5a44', 'brick'], cabin: ['#6a4a2e', 'wood'], market: ['#9a9890', 'panel'], office: ['#7a7e86', 'panel'], shop: ['#a89a80', 'panel'], warehouse: ['#7e8488', 'metal'], police: ['#a8aab0', 'panel'] };
function drawFacade(g, b, W, FH, rand) {
  let [col, kind] = FACADE_LOOK[b.type] || FACADE_LOOK.house;
  const hw = b.type === 'house' ? (houseWallMat(b, false), HOUSE_WALLS[b.wallK]) : null, dmg = hw ? b.dmg : 0;   // 第 227 項：民房的南面外牆跟著那棟的外牆種類（第 225 項）、損壞程度（第 226 項）
  if (hw) { col = hw.base; kind = hw.k; }
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  R(0, 0, W, FH, col);
  if (kind === 'plaster') {                            // 灰泥：斑點＋幾塊剝落露出裡面的紅磚
    for (let i = 0; i < W * FH / 30; i++) R(rand() * W | 0, rand() * FH | 0, 1, 1, shade(col, -.12));
    for (let k = W / 40 | 0; k >= 0; k--) if (rand() < .6) {
      const px = rand() * (W - 10) | 0, py = 4 + rand() * (FH - 14) | 0, pw = 4 + rand() * 5 | 0;
      R(px - 1, py - 1, pw + 2, 6, shade(col, .15)); R(px, py, pw, 4, '#8a5a44'); R(px, py + 2, pw, 1, '#5e3a2a');
    }
    R(0, FH - 6, W, 4, 'rgba(60,46,28,.2)');
  } else if (kind === 'white') {                       // 白牆：往下流的雨痕＋下緣的污垢
    for (let x = 1; x < W; x += 3 + rand() * 5 | 0) R(x, 3, 1, 3 + rand() * (FH * .6) | 0, 'rgba(70,66,56,.2)');
    R(0, FH - 7, W, 5, 'rgba(70,66,56,.18)');
  } else if (kind === 'siding') {                      // 橫木板：一條條橫的油漆木板，幾處掉漆
    for (let y = 0; y < FH; y += 4) { R(0, y, W, 1, shade(col, .18)); R(0, y + 3, W, 1, shade(col, -.28)); }
    for (let k = W / 24 | 0; k >= 0; k--) if (rand() < .6) R(rand() * (W - 6) | 0, (rand() * (FH / 4 - 1) | 0) * 4 + 1, 3 + rand() * 5 | 0, 2, '#7a6248');
  } else if (kind === 'brick') {                              // 磚牆：一排 4 像素，上下排錯開
    for (let y = 0; y < FH; y += 4) {
      R(0, y + 3, W, 1, shade(col, -.3));
      for (let x = (y / 4) % 2 ? 4 : 0; x < W; x += 8) R(x, y, 1, 3, shade(col, -.25));
      for (let x = 0; x < W; x += 8) if (rand() < .2) R(x + 1, y, 6, 3, shade(col, (rand() - .5) * .2));
    }
  } else if (kind === 'metal') {                       // 倉庫：鐵皮直紋（第 158 項）
    for (let x = 0; x < W; x += 4) { R(x, 0, 1, FH, shade(col, .12)); R(x + 2, 0, 1, FH, shade(col, -.18)); }
    for (let i = 0; i < W / 6; i++) R(rand() * W | 0, rand() * FH | 0, 1 + rand() * 3 | 0, 1, 'rgba(120,56,24,.4)');   // 鏽
  } else if (kind === 'wood') {                        // 木屋：橫向木板
    for (let y = 0; y < FH; y += 5) { R(0, y + 4, W, 1, shade(col, -.35)); R(0, y, W, 1, shade(col, .12)); }
    for (let x = 6; x < W; x += 22) R(x, 0, 1, FH, shade(col, -.25));
  } else {                                             // 水泥／板材：大塊的接縫
    for (let x = 0; x < W; x += 24) R(x, 0, 1, FH, shade(col, -.18));
    for (let i = 0; i < W * FH / 40; i++) R(rand() * W | 0, rand() * FH | 0, 1, 1, shade(col, (rand() - .5) * .2));
  }
  for (let i = 0; i < 3; i++) R(rand() * W | 0, rand() * FH * .5 | 0, 2, 4 + rand() * 8 | 0, 'rgba(0,0,0,.1)');   // 雨水污痕
  if (dmg) for (let ty = 0; ty * TILE < FH; ty++) for (let tx = 0; tx < b.w; tx++) wallDamage(g, tx * TILE, ty * TILE, dmg, b.x, b.y + 50);   // 第 227 項：裂縫、藤蔓、破洞釘木板（燒焦第 236 項已全部拿掉）
  const two = !!b.up, tall = two && FH >= 3 * TILE;     // tall：3 格高的外牆（下面 2 格一樓、上面 1 格二樓）
  const floorY = tall ? TILE : FH / 2;                  // 樓板線的位置
  if (two) { R(0, floorY - 1, W, 2, shade(col, -.35)); R(0, floorY + 1, W, 1, shade(col, .15)); }   // 樓板線
  // 第 149 項：窗戶只是「畫的位置」往上移到腰部高度（不再貼地像落地窗）；規則上還是南面外牆那一排的窗戶
  //   平房：窗戶在兩格外牆的中間偏上；3 格高的外牆：一樓窗戶在下面兩格的中間偏上、二樓窗戶在最上面那格
  const y1F = tall ? TILE + 5 : two ? FH - TILE : FH - TILE - 11;
  b.fRects = [];                                        // 外牆上窗戶、門的範圍（裂痕要避開，第 150 項）
  const win = (x, y, pL, pR) => {                      // pL/pR：左右也是窗戶 → 連成一整片（第 145 項）
    const x0 = x + (pL ? 0 : 2), x1 = x + 16 - (pR ? 0 : 2);
    b.fRects.push([x0 - 1, y + 2, x1 - x0 + 2, 14]);
    R(x0, y + 3, x1 - x0, 10, '#2a2c30'); R(x0 + (pL ? 0 : 1), y + 4, x1 - x0 - (pL ? 0 : 1) - (pR ? 0 : 1), 8, '#5a88a2');
    R(x0 + (pL ? 0 : 1), y + 4, x1 - x0 - (pL ? 0 : 1) - (pR ? 0 : 1), 3, '#7ab0c8');
    if (pL) R(x, y + 4, 1, 8, '#3a3e44'); else if (!pR) R(x + 7, y + 4, 1, 8, '#2a2c30');   // 中間的細窗櫺
    if (!pL) R(x0 + 2, y + 5, 3, 1, '#d8f0ff');                                         // 反光只在第一格
    if (dmg) { const gx = x0 + (pL ? 0 : 1); winDamage(g, x, y, dmg, gx, y + 4, x1 - (pR ? 0 : 1) - gx, 8, b.x, b.y + 50 + y); }   // 第 227 項：窗戶破掉／釘木板
    R(x + (pL ? 0 : 1), y + 13, 16 - (pL ? 0 : 1) - (pR ? 0 : 1), 2, shade(col, .3)); R(x + (pL ? 0 : 1), y + 15, 16 - (pL ? 0 : 1) - (pR ? 0 : 1), 1, 'rgba(0,0,0,.35)');   // 窗台（連在一起）
  };
  const yS = b.y + b.h - 1;                            // 南面外牆那一排
  for (let tx = b.x; tx < b.x + b.w; tx++) {
    const w1 = d => M.t[yS * M.w + tx + d] === T_WIN, w2 = d => two && tx + d - b.x >= 0 && tx + d - b.x < b.w && b.up.t[(b.h - 1) * b.w + tx + d - b.x] === T_WIN;
    if (w1(0)) win((tx - b.x) * TILE, y1F, w1(-1), w1(1));                                  // 1F 的窗戶（腰部高度）
    if (w2(0)) win((tx - b.x) * TILE, 0, w2(-1), w2(1));                                    // 2F 的窗戶：上面那格
  }
  // 門：南面的門畫成門洞——上面那格是門框＋暗暗的門內，下面那格不蓋（看得到門墊、走得進去）
  for (let tx = b.x; tx < b.x + b.w; tx++) if (M.doors.has(tx + ',' + yS)) {
    const x = (tx - b.x) * TILE, left = !M.doors.has((tx - 1) + ',' + yS), right = !M.doors.has((tx + 1) + ',' + yS);
    b.fRects.push([x - 1, FH - TILE - 11, TILE + 2, TILE + 11]);
    R(x, FH - TILE - 8, TILE, 8 + TILE, '#14110e');                                   // 門內（暗）
    R(x, FH - TILE - 10, TILE, 2, shade(col, -.45));                                  // 門楣
    if (left) R(x, FH - TILE - 10, 2, TILE + 10, shade(col, -.45));
    if (right) R(x + TILE - 2, FH - TILE - 10, 2, TILE + 10, shade(col, -.45));
  }
  // 第 158 項：倉庫的鐵捲門（4 格寬）——關著的整片鐵捲門蓋到地面；開著的只拉起一半（上半部看得到捲起來的門片，下面那格是門洞，走得進去）
  for (const r of b.rollers || []) {
    const x = (r.x - b.x) * TILE, w = r.w * TILE, top = FH - TILE - 12, bot = r.open ? FH - TILE - 1 : FH - 2;
    b.fRects.push([x - 2, top - 3, w + 4, FH - top + 3]);
    R(x - 2, top - 4, w + 4, 4, shade(col, -.5)); R(x - 2, top - 4, w + 4, 1, shade(col, -.2));   // 上面的捲軸箱
    R(x - 2, top, 2, FH - top - 2, '#3a3e42'); R(x + w, top, 2, FH - top - 2, '#3a3e42');          // 兩邊的導軌
    R(x, top, w, bot - top, '#8e9496');
    for (let y = top + 1; y < bot; y += 2) R(x, y, w, 1, '#6e7476');                               // 一條一條的門片
    R(x, bot - 2, w, 2, '#4a4e52');                                                                // 門的下緣
    if (!r.open) { R(x + (w >> 1) - 3, bot - 5, 6, 2, '#2a2c2e'); for (let k = 0; k < 4; k++) R(x + rand() * (w - 6) | 0, top + rand() * (bot - top - 4) | 0, 3, 2, 'rgba(110,50,20,.5)'); }   // 把手、鏽
  }
  R(0, 0, W, 3, 'rgba(0,0,0,.45)'); R(0, 3, W, 1, 'rgba(0,0,0,.2)');                  // 屋簷的影子
  R(0, FH - 2, W, 2, shade(col, -.45));                                               // 牆腳
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, FH - 1);
}
// 第 229 項：民房的屋頂種類（每棟隨機，存在 b.roofK）：瓦片 45%、瀝青瓦 25%、鐵皮浪板 15%、平屋頂 15%
const ROOF_KINDS = ['tile', 'shingle', 'metal', 'flat'];
function houseRoofK(b) {
  if (b.roofK === undefined) { const r = Math.random(); b.roofK = r < .45 ? 0 : r < .7 ? 1 : r < .85 ? 2 : 3; }
  if (b.hip === undefined) b.hip = b.roofK !== 3 && Math.random() < .4;   // 第 231 項：斜屋頂有 4 成是四坡頂
  return b.roofK;
}
function mixHex(a, c, t) {                  // 兩個顏色混合（t＝c 佔的比例），回傳 #rrggbb
  const p = parseInt(a.slice(1), 16), q = parseInt(c.slice(1), 16), m = s => Math.round((p >> s & 255) * (1 - t) + (q >> s & 255) * t);
  return '#' + [16, 8, 0].map(s => m(s).toString(16).padStart(2, '0')).join('');
}
// opt.horiz：指定屋脊方向（四坡頂兩端的三角形用，跟主屋脊垂直）；opt.texOnly：只畫斜面的材質（不畫屋脊、煙囪、小物件）
function gableRoof(g, b, W, H, rand, opt = {}) {
  const horiz = opt.horiz !== undefined ? opt.horiz : W >= H, L = horiz ? W : H, D = horiz ? H : W, mid = Math.round(D / 2);   // 屋脊沿著長邊
  const R = (u, v, w, h, c) => { g.fillStyle = c; horiz ? g.fillRect(u, v, w, h) : g.fillRect(v, u, h, w); };   // u：沿屋脊、v：垂直屋脊
  const style = b.type === 'house' ? ROOF_KINDS[b.roofK] : 'tile';   // 第 229 項：民房的屋頂有瓦片、瀝青瓦、鐵皮三種斜屋頂
  let rc = b.col;                                                    // 屋脊、屋簷用的顏色（跟著屋頂種類）
  const slope = v => { const lit = v < mid, t = lit ? v / mid : (v - mid) / (D - mid); return lit ? .04 + t * .14 : -.18 - (1 - t) * .12; };
  if (style === 'shingle') {                                        // 瀝青瓦：顏色偏暗（屋頂色混深灰）、一片片寬寬平平的；磨白的、掉了露出木板的
    const col = rc = mixHex(b.col, '#3a3a3e', .55);
    for (let v = 0; v < D; v += 4) {
      const row = v / 4 | 0, base = slope(v);
      for (let u = -(row % 2) * 4; u < L; u += 8) {
        const r = rand();
        const c = r < .02 ? '#5a3e24' : r > .95 ? shade(col, base + .16) : shade(col, base + (r - .5) * .05);
        R(Math.max(0, u), v, 8 - (u < 0 ? -u : 0), 4, c);
        if (u > 0) R(u, v, 1, 4, 'rgba(0,0,0,.2)');
      }
      R(0, v < mid ? v : v + 3, L, 1, 'rgba(0,0,0,.28)');
    }
  } else if (style === 'metal') {                                   // 鐵皮浪板：從屋脊往屋簷的直紋、幾片生鏽、鏽水往下流
    if (!b.metalC) b.metalC = ['#7a8288', '#6a7c70', '#8a6a5e'][rand() * 3 | 0];   // 鍍鋅灰、褪色綠、褪色紅（記住，四坡頂的兩端同一色）
    const col = rc = b.metalC;
    for (let v = 0; v < D; v++) R(0, v, L, 1, shade(col, slope(v)));
    for (let u = 0; u < L; u += 3) { R(u, 0, 1, D, 'rgba(255,255,255,.12)'); R(u + 1, 0, 1, D, 'rgba(0,0,0,.18)'); }
    for (let u = 0; u < L; u += 24) {
      R(u, 0, 1, D, 'rgba(0,0,0,.32)');                              // 浪板的接縫
      if (rand() < .35) R(u + 1, 0, 23, D, 'rgba(120,58,22,.4)');   // 整片生鏽
    }
    for (let i = 0; i < L / 6; i++) {                               // 鏽水痕：從屋脊往屋簷流（上淡下濃）
      const u = (rand() * L / 3 | 0) * 3 + 1, up = rand() < .5, len = 4 + rand() * (D / 2 - 4) | 0;
      for (let k = 0; k < len; k++) R(u, up ? mid - 3 - k : mid + 3 + k, 1, 1, `rgba(140,66,24,${(.1 + k / len * .45).toFixed(2)})`);
    }
    for (let i = 0; i < L * D / 300; i++) R(rand() * L | 0, rand() * D | 0, 2 + rand() * 4 | 0, 1 + rand() * 2 | 0, 'rgba(120,56,22,.45)');   // 鏽斑
  } else
  // 斜面＋瓦片：每排高 3 像素、每片寬 5 像素，上下排交錯；顏色有一點深淺變化
  for (let v = 0; v < D; v += 3) {
    const lit = v < mid, row = v / 3 | 0;
    // 越靠近屋脊越亮（亮面）／越暗（暗面），看起來有斜度
    const t = lit ? v / mid : (v - mid) / (D - mid), base = lit ? .04 + t * .14 : -.18 - (1 - t) * .12;
    for (let u = -(row % 2) * 3; u < L; u += 6) {
      const r = rand();
      let c = shade(b.col, base + (r - .5) * .06);
      if (r < .012) c = shade(b.col, -.65);                      // 掉了一片瓦（破洞）
      R(Math.max(0, u), v, 6 - (u < 0 ? -u : 0), 3, c);
      if (u > 0) R(u, v, 1, 3, 'rgba(0,0,0,.14)');               // 瓦片之間的縫
      if (r > .982) R(Math.max(0, u), v, 5, 3, 'rgba(84,104,52,.5)');   // 青苔
    }
    R(0, lit ? v : v + 2, L, 1, 'rgba(0,0,0,.24)');                // 每排瓦片的陰影線（朝屋簷那一側）
  }
  if (opt.texOnly) return;
  // 第 231 項：四坡頂（四面都往下斜）——兩端各一個三角形斜面（瓦片方向轉 90 度、左邊亮右邊暗），屋脊變短，四個角各一條斜脊
  const hip = b.type === 'house' && b.hip, ins = hip ? Math.min(mid, (L >> 1) - 2) : 0;
  if (hip) {
    const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
    gableRoof(tc.getContext('2d'), b, W, H, rand, { horiz: !horiz, texOnly: true });   // 轉 90 度的斜面材質
    const tri = (pts, dark) => {
      g.save(); g.beginPath(); pts.forEach(([u, v], k) => { const [x, y] = horiz ? [u, v] : [v, u]; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.clip();
      g.drawImage(tc, 0, 0); if (dark) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, W, H); }
      g.restore();
    };
    tri([[0, 0], [ins, mid], [0, D]], false); tri([[L, 0], [L - ins, mid], [L, D]], true);
    const hipLine = (u0, v0, u1, v1) => {                            // 斜脊：一條深色的粗線＋一條亮線
      const P = (u, v) => horiz ? [u, v] : [v, u], [x0, y0] = P(u0, v0), [x1, y1] = P(u1, v1);
      g.lineCap = 'round';
      g.strokeStyle = shade(rc, -.32); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = shade(rc, .2); g.lineWidth = 1; g.beginPath(); g.moveTo(x0 - .5, y0 - .5); g.lineTo(x1 - .5, y1 - .5); g.stroke();
    };
    hipLine(1, 1, ins, mid); hipLine(1, D - 1, ins, mid); hipLine(L - 1, 1, L - ins, mid); hipLine(L - 1, D - 1, L - ins, mid);
  }
  // 屋脊蓋瓦：一條比較深的帶子，上緣一條亮線，暗面那側多一條影子（四坡頂的屋脊比較短）
  R(ins, mid - 2, L - ins * 2, 4, shade(rc, -.32));
  R(ins, mid - 2, L - ins * 2, 1, shade(rc, .32));
  R(ins, mid + 2, L - ins * 2, 1, 'rgba(0,0,0,.35)');
  for (let u = ins + 3; u < L - ins; u += 5) R(u, mid - 1, 1, 3, 'rgba(0,0,0,.3)');
  // 兩端的封簷板、四周屋簷（四坡頂沒有封簷板）
  if (!hip) { R(0, 0, 2, D, shade(rc, -.5)); R(L - 2, 0, 2, D, shade(rc, -.5)); }
  R(0, 0, L, 1, shade(rc, .25));                                    // 亮面那側的屋簷反光
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
  // 煙囪（民房才有）：放在亮面斜坡上，右下角有影子
  const occ = [];                                                    // 屋頂上已經放了東西的範圍（u, v, 長, 寬），小物件不要疊在一起
  if (b.type === 'house' && style !== 'metal' && rand() < .8) {
    const u = Math.round(L * (.2 + rand() * .55)), v = Math.max(3, Math.round(mid * .35));
    const [cx, cy] = horiz ? [u, v] : [v, u];
    occ.push([u - 2, v - 2, 10, 11]);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx + 2, cy + 2, 6, 7);
    g.fillStyle = '#6e4638'; g.fillRect(cx, cy, 6, 7);
    g.fillStyle = '#8a5a48'; g.fillRect(cx, cy, 6, 1);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(cx, cy + 3, 6, 1); g.fillRect(cx + 3, cy + 1, 1, 2); g.fillRect(cx + 1, cy + 4, 1, 3);
    g.fillStyle = '#1a1210'; g.fillRect(cx + 1, cy + 1, 4, 2);       // 煙囪口
  }
  // 雨水污痕
  for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(rand() * W | 0, rand() * H | 0, 4 + rand() * 8 | 0, 2 + rand() * 4 | 0); }
  if (b.type === 'house') roofProps(g, b, horiz, L, D, mid, occ, rand);
}
// 第 230 項：民房斜屋頂上的小物件（隨機）：太陽能板、電視天線、衛星小耳朵、掉在屋頂上的雜物（樹枝、輪胎、塑膠袋）
// 位置用 u（沿屋脊）、v（垂直屋脊）找空位，畫的時候換成真正的 x, y；光從左上來，影子往右下
function roofProps(g, b, horiz, L, D, mid, occ, rand) {
  const XY = (u, v) => horiz ? [u, v] : [v, u];
  const free = (u, v, lu, lv) => u >= 3 && v >= 2 && u + lu <= L - 3 && v + lv <= D - 2 && !occ.some(([a, c, la, lc]) => u < a + la && u + lu > a && v < c + lc && v + lv > c);
  const spot = (lu, lv, v0, v1) => {                                 // 在 v0～v1 之間隨機找一個空位
    for (let k = 0; k < 12; k++) { const u = 3 + rand() * (L - 6 - lu) | 0, v = v0 + rand() * Math.max(1, v1 - v0 - lv) | 0; if (free(u, v, lu, lv)) { occ.push([u - 1, v - 1, lu + 2, lv + 2]); return [u, v]; } }
    return null;
  };
  const F = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const UV = (u, v, lu, lv, c) => { const [x, y] = XY(u, v); g.fillStyle = c; horiz ? g.fillRect(x, y, lu, lv) : g.fillRect(x, y, lv, lu); };
  if (rand() < .25 && mid >= 12) {                                   // 太陽能板：亮面斜坡上一排 2～3 片（深藍、白格線、銀框），偶爾一片裂掉
    const n = 2 + (rand() * 2 | 0), lu = n * 11 + 1, p = spot(lu, 9, 2, mid - 2);
    if (p) {
      const [u, v] = p;
      UV(u + 2, v + 2, lu, 9, 'rgba(0,0,0,.35)'); UV(u, v, lu, 9, '#a4aab0');
      for (let i = 0; i < n; i++) {
        UV(u + 1 + i * 11, v + 1, 10, 7, '#1e2a4a');
        for (let k = 3; k < 10; k += 3) UV(u + 1 + i * 11 + k, v + 1, 1, 7, '#3a4c78');
        UV(u + 1 + i * 11, v + 4, 10, 1, '#3a4c78');
        UV(u + 2 + i * 11, v + 2, 2, 1, 'rgba(200,220,255,.5)');        // 反光
        if (rand() < .25) { UV(u + 4 + i * 11, v + 2, 1, 5, '#c8d4e8'); UV(u + 5 + i * 11, v + 3, 2, 1, '#c8d4e8'); UV(u + 3 + i * 11, v + 5, 1, 2, '#c8d4e8'); }   // 裂掉
      }
    }
  }
  if (rand() < .35) {                                                // 電視天線：屋脊上一根桿子＋幾根橫的天線（魚骨）
    const p = spot(14, 9, mid - 5, mid + 5);
    if (p) {
      const [u, v] = p, [x, y] = XY(u, v + 4), bent = rand() < .3;    // 有的被風吹歪
      g.save(); g.translate(x, y); if (!horiz) g.rotate(Math.PI / 2); if (bent) g.rotate(-.35);
      F(2, 2, 14, 1, 'rgba(0,0,0,.35)');
      for (let k = 0; k < 4; k++) F(3 + k * 3 + 1, -3 + k * .5 + 2 | 0, 1, 7 - k, 'rgba(0,0,0,.35)');
      F(0, 0, 14, 1, '#9a9ea2');
      for (let k = 0; k < 4; k++) F(3 + k * 3, -3 + k * .5 | 0, 1, 7 - k, '#b4b8bc');
      F(0, -1, 2, 3, '#5a5e62');
      g.restore();
    }
  }
  if (rand() < .2) {                                                 // 衛星小耳朵：一個淡灰色的圓盤＋伸出去的接收頭
    const p = spot(9, 9, 2, D - 2);
    if (p) {
      const [u, v] = p, [x, y] = XY(u + 4, v + 4);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 2, y + 2, 4, 0, 7); g.fill();
      g.fillStyle = '#8a8c8a'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
      g.fillStyle = '#d8d8d2'; g.beginPath(); g.arc(x - .5, y - .5, 3.2, 0, 7); g.fill();
      F(x, y, 4, 1, '#5a5c5a'); F(x + 3, y - 1, 2, 2, '#3a3c3a');      // 接收頭
    }
  }
  const nJunk = (b.dmg === 2 ? 2 : b.dmg === 1 ? 1 : 0) + (rand() < .3 ? 1 : 0);   // 雜物：越破的房子越多
  for (let i = 0; i < nJunk; i++) {
    const kind = rand() * 3 | 0;
    if (kind === 0) {                                                // 樹枝：一根彎彎的褐色樹枝＋幾根小枝＋幾片葉子
      const p = spot(14, 6, 2, D - 2); if (!p) continue;
      const [u, v] = p, [x, y] = XY(u, v + 3);
      g.save(); g.translate(x, y); g.rotate((rand() - .5) * 1.2 + (horiz ? 0 : Math.PI / 2));
      F(1, 1, 13, 1, 'rgba(0,0,0,.3)'); F(0, 0, 13, 1, '#5a3c22'); F(4, -2, 1, 2, '#5a3c22'); F(8, 1, 1, 2, '#5a3c22'); F(10, -1, 1, 1, '#5a3c22');
      for (const [lx, ly] of [[3, -3], [7, 2], [11, -2], [13, 1]]) F(lx, ly, 2, 2, rand() < .5 ? '#4a6a30' : '#6a7a34');
      g.restore();
    } else if (kind === 1) {                                         // 舊輪胎：黑色的圈
      const p = spot(9, 9, 2, D - 2); if (!p) continue;
      const [u, v] = p, [x, y] = XY(u + 4, v + 4);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 2, y + 2, 4, 0, 7); g.fill();
      g.fillStyle = '#1e1e20'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
      g.fillStyle = '#3a3a3e'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
      g.fillStyle = '#141416'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill();
      F(x - 3, y - 2, 2, 1, 'rgba(255,255,255,.18)');
    } else {                                                         // 塑膠袋：皺皺的一小團（白／藍／紅）
      const p = spot(6, 5, 2, D - 2); if (!p) continue;
      const [u, v] = p, [x, y] = XY(u, v), c = ['#e4e2da', '#5a7ac0', '#c05048'][rand() * 3 | 0];
      F(x + 1, y + 1, 6, 4, 'rgba(0,0,0,.25)'); F(x, y + 1, 6, 3, c); F(x + 1, y, 3, 1, c); F(x + 4, y + 3, 2, 2, c);
      F(x + 1, y + 1, 2, 1, shade(c, .3)); F(x + 3, y + 2, 2, 1, shade(c, -.25));
    }
  }
}
// 招牌的位置（屋頂座標）：預設在屋頂正中間；如果擋到門口（門開在附近的牆上），就往上或往下移開
function signRect(b) {
  const W = b.w * TILE, H = b.h * TILE, w = 64, h = 20;
  const blocks = y => [...M.doors].some(s => {
    const [dx, dy] = s.split(',').map(Number), px = (dx - b.x) * TILE, py = (dy - b.y) * TILE;
    return px < W / 2 + w / 2 + 8 && px + TILE > W / 2 - w / 2 - 8 && py < y + h + 8 && py + TILE > y - 8;
  });
  let y = (H - h) / 2 | 0;
  for (const dy of [0, -TILE, TILE, -TILE * 2, TILE * 2]) if (!blocks(y + dy) && y + dy > TILE && y + dy + h < H - TILE) { y += dy; break; }
  // （屋頂已經往上縮、不含外牆那兩格，所以這裡的 H 只算屋頂部分）
  return { x: (W - w) / 2 | 0, y, w, h };
}
// 倉庫的屋頂（第 158 項）：鐵皮浪板（一條一條的亮暗直紋）、幾片半透明的採光板、鏽斑、屋脊一條橫的蓋板
function metalRoof(g, b, W, H, rand) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  R(0, 0, W, H, b.col);
  for (let x = 0; x < W; x += 4) { R(x, 0, 1, H, shade(b.col, .14)); R(x + 2, 0, 1, H, shade(b.col, -.16)); }   // 浪板的直紋
  for (let x = 0; x < W; x += 48) R(x, 0, 1, H, 'rgba(0,0,0,.3)');                                         // 浪板的接縫
  const S = signRect(b), onSign = (x, y, w, h) => x < S.x + S.w + 4 && x + w > S.x - 4 && y < S.y + S.h + 4 && y + h > S.y - 4;
  for (let x = 20; x + 20 < W; x += 64) for (const y of [H * .2 | 0, H * .62 | 0]) {                      // 採光板（淡淡的米白色、半透明）
    if (onSign(x, y, 16, 22)) continue;
    R(x, y, 16, 22, 'rgba(220,226,200,.55)'); for (let k = 2; k < 16; k += 4) R(x + k, y, 1, 22, 'rgba(160,166,140,.5)');
    if (rand() < .3) R(x + 4, y + 6, 7, 6, '#141618');                                                    // 破掉的採光板
  }
  R(0, (H >> 1) - 2, W, 4, shade(b.col, -.25)); R(0, (H >> 1) - 2, W, 1, shade(b.col, .25));            // 屋脊蓋板
  // 第 160 項：生鏽——有幾片浪板整片鏽成深橘褐色；沿著直紋往下流的鏽水痕（上淡下濃）；接縫、螺絲一圈一圈的鏽；屋簷一整排鏽；偶爾鏽穿的小洞
  for (let x = 0; x < W; x += 48) if (rand() < .3) { R(x + 1, 0, 47, H, 'rgba(120,58,22,.45)'); for (let k = 0; k < 47; k += 4) R(x + 1 + k, 0, 1, H, 'rgba(160,84,34,.35)'); }
  for (let i = 0; i < W / 5; i++) {
    const x = (rand() * W / 4 | 0) * 4 + 2, y0 = rand() * H * .8 | 0, len = 6 + rand() * 26 | 0;
    for (let k = 0; k < len; k++) { g.fillStyle = `rgba(${130 + rand() * 30 | 0},${60 + rand() * 15 | 0},22,${(.12 + k / len * .5).toFixed(2)})`; g.fillRect(x, y0 + k, 1, 1); }
  }
  for (let x = 0; x < W; x += 48) for (let y = 6; y < H; y += 14) { g.fillStyle = 'rgba(140,66,24,.55)'; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#3a2a1e'; g.fillRect(x, y, 1, 1); }   // 螺絲旁的鏽
  for (const yy of [0, H - 4]) for (let x = 0; x < W; x++) if (rand() < .6) R(x, yy + (rand() * 4 | 0), 1, 1 + rand() * 2 | 0, 'rgba(140,66,24,.6)');   // 屋簷的鏽
  for (let i = 0; i < W * H / 260; i++) { g.fillStyle = `rgba(${110 + rand() * 40 | 0},${50 + rand() * 20 | 0},20,${.25 + rand() * .3})`; g.fillRect(rand() * W | 0, rand() * H | 0, 2 + rand() * 6 | 0, 1 + rand() * 3 | 0); }   // 鏽斑
  for (let i = 0; i < 2; i++) if (rand() < .6) { const hx = 10 + rand() * (W - 20) | 0, hy = 6 + rand() * (H - 12) | 0; R(hx - 2, hy - 1, 6, 4, 'rgba(120,58,22,.8)'); R(hx - 1, hy, 4, 2, '#100c0a'); }   // 鏽穿的小洞
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
}
function flatRoof(g, b, W, H, rand) {
  // 平屋頂的底色：建築的顏色混一半灰色（水泥／防水層），才不會看起來像水或地板
  const n = parseInt(b.col.slice(1), 16), mixC = (v, gr) => Math.round(v * .45 + gr * .55);
  const col = '#' + [mixC(n >> 16, 104), mixC(n >> 8 & 255, 104), mixC(n & 255, 98)].map(v => v.toString(16).padStart(2, '0')).join('');
  b = { ...b, col };
  g.fillStyle = shade(col, -.1); g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 5; i++) {                             // 碎石：一點一點深淺不同
    g.fillStyle = shade(col, (rand() - .55) * .3); g.fillRect(rand() * W | 0, rand() * H | 0, 1, 1);
  }
  g.fillStyle = 'rgba(0,0,0,.07)';                                  // 防水層的接縫
  for (let x = 24; x < W; x += 24) g.fillRect(x, 0, 1, H);
  for (let i = 0; i < 4; i++) {                                     // 積水留下的污漬
    g.beginPath(); g.ellipse(rand() * W, H * .4 + rand() * H * .5, 6 + rand() * 10, 3 + rand() * 4, 0, 0, 7); g.fill();
  }
  const box = (x, y, w, h, top, side) => {                          // 屋頂上的方塊（有影子、有立體邊）
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, y + 2, w, h);
    g.fillStyle = side; g.fillRect(x, y, w, h);
    g.fillStyle = top; g.fillRect(x, y, w, h - 2);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 1);
  };
  const ac = (x, y) => {                                            // 冷氣主機：灰色箱子＋風扇
    box(x, y, 12, 10, '#b4b8bc', '#7c8084');
    g.fillStyle = '#3a3e42'; g.beginPath(); g.arc(x + 6, y + 4, 3, 0, 7); g.fill();
    g.fillStyle = '#7c8084'; g.fillRect(x + 3, y + 4, 7, 1); g.fillRect(x + 6, y + 1, 1, 7);
  };
  const vent = (x, y) => { box(x, y, 5, 5, '#8a8e92', '#5a5e62'); g.fillStyle = '#2a2c2e'; g.fillRect(x + 1, y + 1, 3, 2); };
  // 招牌放在屋頂正中間：屋頂上的設備都要避開招牌那一塊（留 4 像素空隙）
  const S = signRect(b), onSign = (x, y, w, h) => x < S.x + S.w + 4 && x + w > S.x - 4 && y < S.y + S.h + 4 && y + h > S.y - 4;
  const ventFree = (x0, x1, y0, y1) => {                            // 隨機找一個不擋招牌的位置放通風口
    for (let k = 0; k < 8; k++) { const x = x0 + rand() * (x1 - x0) | 0, y = y0 + rand() * (y1 - y0) | 0; if (!onSign(x, y, 7, 7)) { vent(x, y); return; } }
  };
  if (b.type === 'house') {                                         // 第 229 項：民房的平屋頂（頂樓）：水塔、曬衣架、一個通風口
    const tx = W - 14 - (rand() * Math.max(1, W * .3) | 0), ty = 12 + (rand() * Math.max(1, H - 30) | 0);   // 水塔：架子＋圓桶
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(tx + 3, ty + 3, 8, 0, 7); g.fill();
    g.fillStyle = '#4a4e52'; g.fillRect(tx - 8, ty - 8, 2, 16); g.fillRect(tx + 6, ty - 8, 2, 16);
    const tankC = rand() < .5 ? '#c8ccd0' : '#4a72a8';                // 不鏽鋼（銀色）／塑膠（藍色）
    g.fillStyle = shade(tankC, -.25); g.beginPath(); g.arc(tx, ty, 7, 0, 7); g.fill();
    g.fillStyle = tankC; g.beginPath(); g.arc(tx, ty, 6, 0, 7); g.fill();
    g.fillStyle = shade(tankC, -.35); g.beginPath(); g.arc(tx, ty, 2, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(tx - 4, ty - 4, 3, 1);
    if (W >= 64 && rand() < .8) {                                    // 曬衣架：兩根柱子＋三條線，有的還掛著衣服
      const x0 = 10, x1 = Math.min(x0 + 34, tx - 14), y0 = H - 20;
      if (x1 - x0 > 16) {
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x0 + 1, y0 + 2, 2, 10); g.fillRect(x1 + 1, y0 + 2, 2, 10);
        g.fillStyle = '#6a6e72'; g.fillRect(x0 - 1, y0, 2, 10); g.fillRect(x1 - 1, y0, 2, 10);
        g.fillStyle = '#9a9ea2'; for (const k of [1, 5, 9]) g.fillRect(x0, y0 + k, x1 - x0, 1);
        for (let x = x0 + 3; x < x1 - 4; x += 5 + (rand() * 4 | 0)) if (rand() < .5) { g.fillStyle = ['#c84a3a', '#e8e4d8', '#4a6ab0', '#d8b040'][rand() * 4 | 0]; g.fillRect(x, y0 + (rand() < .5 ? 1 : 5), 3, 3); }
      }
    }
    vent(8 + (rand() * (W * .3) | 0), 8);
  } else if (b.type === 'market') {
    // 天窗：中間幾塊大的藍色玻璃（有框、有反光，其中一塊破了）；擋到招牌的那塊不放
    const sy = H * .4 | 0, n = Math.max(2, Math.floor((W - 40) / 70)), gap = (W - 40) / n;
    for (let i = 0; i < n; i++) {
      const x = 20 + i * gap + (gap - 40) / 2 | 0;
      if (onSign(x, sy, 42, 20)) continue;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, sy + 2, 40, 18);
      g.fillStyle = '#3a4248'; g.fillRect(x, sy, 40, 18);
      g.fillStyle = i === 1 ? '#1c2228' : '#5a88a2'; g.fillRect(x + 2, sy + 2, 36, 14);
      g.fillStyle = '#3a4248'; for (let k = 1; k < 4; k++) g.fillRect(x + k * 10, sy + 2, 1, 14);
      g.fillRect(x + 2, sy + 9, 36, 1);
      if (i !== 1) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 3, sy + 3, 5, 1); g.fillRect(x + 3, sy + 4, 2, 1); g.fillRect(x + 23, sy + 3, 4, 1); }
      else { g.fillStyle = '#5a88a2'; g.fillRect(x + 3, sy + 3, 6, 5); g.fillRect(x + 30, sy + 11, 7, 4); }   // 破掉的天窗：只剩邊角的玻璃
    }
    for (let i = 0; i < 4; i++) { const x = 16 + i * ((W - 44) / 3) | 0; if (!onSign(x, H - 20, 14, 12)) ac(x, H - 20); }
    for (let i = 0; i < 3; i++) ventFree(30, W - 30, H * .22, H * .3);
  } else {
    box(W - 26, H - 26, 16, 14, '#6e7276', '#4a4e52');              // 樓梯間（頂樓出入口）
    g.fillStyle = '#2a2c2e'; g.fillRect(W - 21, H - 15, 6, 3);
    ac(10, H - 22); ac(28, H - 22);
    for (let i = 0; i < 3; i++) ventFree(12, W - 38, H * .2, H * .32);
    if (b.type === 'office') {                                       // 水塔（加油站的小商店沒有）
      const tx = W * .72 | 0, ty = onSign(W * .72 - 12, H * .5 - 12, 24, 24) ? H * .25 | 0 : H * .5 | 0;   // 圓形，有影子、外框、頂蓋（擋到招牌就往上移）
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(tx + 2, ty + 2, 10, 0, 7); g.fill();
      g.fillStyle = '#7a6a58'; g.beginPath(); g.arc(tx, ty, 10, 0, 7); g.fill();
      g.fillStyle = '#9a8a74'; g.beginPath(); g.arc(tx, ty, 8, 0, 7); g.fill();
      g.fillStyle = '#5a4c3e'; g.beginPath(); g.arc(tx, ty, 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(tx - 5, ty - 6, 4, 1);
    }
  }
  // 女兒牆：四周一圈比較亮的矮牆，內側有影子
  g.fillStyle = shade(b.col, .22);
  g.fillRect(0, 0, W, 3); g.fillRect(0, H - 3, W, 3); g.fillRect(0, 0, 3, H); g.fillRect(W - 3, 0, 3, H);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(3, 3, W - 6, 1); g.fillRect(3, 3, 1, H - 6);   // 光從左上來：上、左內側有影子
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
}

// ---- 屋頂 ----
// 在屋外：房子蓋著屋頂，看不到裡面。走進屋內：這棟的屋頂淡出。
// 從門口看進去時，視線照得到的範圍屋頂會變透明：直接用「視線的形狀」把屋頂挖掉，邊緣柔化（不是一格一格消失）
// lit = false：畫在黑暗底下（看不到的房子）；lit = true：畫在黑暗上面（從外面看得到的房子，屋頂是亮的）
// ox, oy：鏡頭位置；lit 時回傳一張「亮的屋頂」圖，黑暗層照它的形狀挖洞
const roofTmp = document.createElement('canvas'), rtx = roofTmp.getContext('2d');           // 一棟房子的屋頂（暫存）
const roofLit = document.createElement('canvas'); roofLit.width = VW; roofLit.height = VH;  // 所有亮的屋頂（畫面座標）
const rlx = roofLit.getContext('2d');
function polyPath(g, a) { g.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); }
// 把一棟房子的屋頂畫進 roofTmp：門口、被炸開的洞不蓋；再把視線照得到的室內挖掉
function buildRoof(b, vis, lit) {
  const W = b.w * TILE, H = b.h * TILE, X0 = b.x * TILE, Y0 = b.y * TILE;
  if (roofTmp.width < W || roofTmp.height < H) { roofTmp.width = Math.max(roofTmp.width, W); roofTmp.height = Math.max(roofTmp.height, H); }
  rtx.clearRect(0, 0, W, H);
  if (!b.roofCv) b.roofCv = makeRoof(b);                        // 第一次用到才畫這棟的屋頂
  const doorHalves = [];                                         // 左、上、右門口靠屋內的半格屋頂
  for (let ty = b.y; ty < b.y + b.h; ty++) for (let tx = b.x; tx < b.x + b.w; tx++) {
    const v = M.t[ty * M.w + tx];
    if (v !== T_WALL && v !== T_FLOOR && v !== T_FURN && v !== T_WIN && v !== T_STAIR) continue;   // 被炸開的洞（變成地面）就不蓋
    const u = (tx - b.x) * TILE, w = (ty - b.y) * TILE;
    if (M.doors.has(tx + ',' + ty)) {                              // 門口：從外面看得到入口
      // 下面那面的門：外牆上已經畫了門洞，這格不蓋。左、上、右的門：只露出靠外面的半格，靠屋內的半格照樣蓋屋頂＋一條小雨遮（第 119 項）
      if (ty === b.y + b.h - 1) continue;
      const half = ty === b.y ? [u, w + 8, TILE, 8] : tx === b.x ? [u + 8, w, 8, TILE] : tx === b.x + b.w - 1 ? [u, w, 8, TILE] : null;
      if (!half) continue;
      const [hx, hy, hw, hh] = half;
      doorHalves.push(half);                                       // 第 128 項：這半格也可以被視線看穿（下面挖洞時加進去）
      rtx.drawImage(b.roofCv, hx, hy, hw, hh, hx, hy, hw, hh);
      // 第 129 項：以前在這裡畫一條深色雨遮＋影子，看起來像黑線 → 改成和屋頂邊緣一樣淡淡的收邊
      rtx.fillStyle = 'rgba(255,255,255,.12)';
      if (ty === b.y) rtx.fillRect(hx, hy, hw, 1); else if (tx === b.x) rtx.fillRect(hx, hy, 1, hh); else rtx.fillRect(hx + hw - 1, hy, 1, hh);
      continue;
    }
    rtx.drawImage(b.roofCv, u, w, TILE, TILE, u, w, TILE, TILE);
  }
  // 第 140 項：有二樓的建築，屋頂破洞裡看到的是「二樓的地板和家具」（只畫在黑暗底下那一層，所以洞裡一樣照黑暗規則）
  if (!lit && b.hole && b.hole.roof && b.up) {
    if (!b.up.cv) b.up.cv = makeUpperCanvas(b);
    rtx.save(); rtx.globalCompositeOperation = 'destination-over';
    rtx.beginPath(); rtx.moveTo(...b.hole.pts[0]); for (const p of b.hole.pts) rtx.lineTo(...p); rtx.closePath(); rtx.clip();
    rtx.drawImage(b.up.cv, 0, 0); rtx.restore();
  }
  // （屋頂上的招牌字：第 132 項改到高解析度的文字圖層畫，見 drawLabels）
  // 視線有照進這棟的室內嗎？（先用外框快速排除）有的話，用視線的形狀把屋頂挖掉；外牆那一圈保留
  // （在二樓時不挖：從高處看別棟建築，只看得到屋頂）
  if (!(player && player.fl) && vis.maxX > X0 + TILE && vis.minX < X0 + W - TILE && vis.maxY > Y0 + TILE && vis.minY < Y0 + H - TILE) {
    rtx.save();
    // 可以挖的範圍：室內＋外牆上的窗戶（視線穿過窗戶看進去時，窗戶本身也露出來；沒看向它就照常蓋著）
    if (!b.winTiles) { b.winTiles = []; for (let ty = b.y; ty < b.y + b.h; ty++) for (let tx = b.x; tx < b.x + b.w; tx++) if (M.t[ty * M.w + tx] === T_WIN) b.winTiles.push([(tx - b.x) * TILE, (ty - b.y) * TILE]); }
    rtx.beginPath(); rtx.rect(TILE, TILE, W - TILE * 2, H - TILE * 2);
    for (const [u, w] of b.winTiles) rtx.rect(u, w, TILE, TILE);
    for (const [u, w, dw, dh] of doorHalves) rtx.rect(u, w, dw, dh);   // 門口靠屋內的半格（從門口看進去時一起變透明）
    rtx.clip();
    rtx.globalCompositeOperation = 'destination-out'; rtx.filter = 'blur(1.5px)'; rtx.fillStyle = '#000';
    rtx.translate(-X0, -Y0);
    rtx.beginPath(); polyPath(rtx, vis.fan); polyPath(rtx, vis.near); rtx.fill('nonzero');
    rtx.restore();
  }
  return [W, H, X0, Y0];
}
function drawRoofs(p, lit, vis, ox, oy) {
  const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
  const k = 1 - Math.exp(-frameDt * 8);
  if (lit) rlx.clearRect(0, 0, VW, VH);
  let any = false;
  for (const b of M.buildings) {
    if (!lit) {
      const inside = ptx > b.x && ptx < b.x + b.w - 1 && pty > b.y && pty < b.y + b.h - 1;
      b.alpha += ((inside ? 0 : 1) - b.alpha) * k;
    }
    if (b.alpha < .02) continue;
    if ((b.x + b.w) * TILE < cam.x - 16 || b.x * TILE > cam.x + VW + 16 || (b.y + b.h) * TILE < cam.y - 16 || b.y * TILE > cam.y + VH + 16) continue;   // 不在畫面裡就不畫
    let a = b.alpha;
    if (lit) {
      // 看得到這棟房子的外牆嗎？找房子上離玩家最近的點，往玩家方向退一點（牆外面），檢查視線
      const nx = clamp(p.x, b.x * TILE, (b.x + b.w) * TILE), ny = clamp(p.y, b.y * TILE, (b.y + b.h) * TILE);
      const d = Math.hypot(nx - p.x, ny - p.y);
      if (d >= VIEW) continue;
      const bx = nx + (p.x - nx) / (d || 1) * 10, by = ny + (p.y - ny) / (d || 1) * 10;
      if (!los(p.x, p.y, bx, by)) continue;
      a *= d < VIEW * .6 ? 1 : 1 - (d - VIEW * .6) / (VIEW * .4);   // 越遠越暗
    }
    const [W, H, X0, Y0] = buildRoof(b, vis, lit);
    if (lit) { rlx.globalAlpha = a; rlx.drawImage(roofTmp, 0, 0, W, H, X0 - ox, Y0 - oy, W, H); any = true; }
    else { ctx.globalAlpha = a; ctx.drawImage(roofTmp, 0, 0, W, H, X0, Y0, W, H); ctx.globalAlpha = 1; }
  }
  if (!lit || !any) return null;
  // 亮的屋頂只留在「前方視角＋身邊小圓」裡（背後的屋頂留在黑暗中），邊緣柔化
  // 而且照「視野距離」裁切：和地面的扇形一樣，前 60% 全亮、最後 40% 慢慢變暗，超過視野距離的屋頂留在黑暗裡
  rlx.globalAlpha = 1;
  const px = p.x - ox, py = p.y - oy;
  const fade = rlx.createRadialGradient(px, py, 0, px, py, VIEW);
  fade.addColorStop(0, '#000'); fade.addColorStop(.6, 'rgba(0,0,0,.95)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  rlx.save(); rlx.globalCompositeOperation = 'destination-in'; rlx.filter = 'blur(2px)'; rlx.fillStyle = fade;
  rlx.beginPath();
  rlx.moveTo(px, py); rlx.arc(px, py, VIEW, p.aim - FOV_HALF, p.aim + FOV_HALF); rlx.closePath();
  rlx.moveTo(px + NEAR_R, py); rlx.arc(px, py, NEAR_R, 0, Math.PI * 2);
  rlx.fill('nonzero');
  rlx.restore();
  ctx.drawImage(roofLit, ox, oy);
  return roofLit;
}

// 畫面四邊被 UI 佔掉多少（換算成遊戲畫面的像素）：上方的計時器／任務／提示、下方的血量＋裝備列、右下的操作說明
// 每 0.5 秒量一次就好（UI 大小不常變）
let padCache = { t: 0, l: 0, r: 0, b: 0 }, padTime = 0;
function uiPad() {
  const now = performance.now();
  if (now - padTime < 500) return padCache;
  if (anyUI() || wheel.open) return padCache;                // 第 194 項：介面打開時裝備列會藏起來，這時不重量（不然鏡頭邊界會變、畫面跳一下）
  padTime = now;
  const st = $('stage').getBoundingClientRect(); if (!st.width) return padCache;
  const s = st.height / VH, bottomOf = id => { const r = $(id).getBoundingClientRect(); return r.height ? r.bottom - st.top : 0; };
  const top = Math.max(bottomOf('timer'), bottomOf('bagInfo'), bottomOf('objectives'));
  const bar = $('equipBar').getBoundingClientRect();
  const bottom = bar.height ? st.bottom - bar.top : 0;
  padCache = { t: Math.ceil(top / s) + 4, b: Math.ceil(bottom / s) + 4, l: 16, r: 16 };   // 左右兩側只有角落有 UI，留一點就好
  return padCache;
}
// 出擊時每一幀畫畫面（第 5 步：只負責畫；原本夾在裡面的兩個「更新狀態」搬到下面的 updateRaidVisuals）
function draw() {
  const p = player; FRAME++;
  FLOOR = p.fl || null;                                      // 視線、黑暗都從玩家所在的樓層看
  // 攝影機跟著玩家，平常會稍微往滑鼠方向偏移（看得比較遠）；
  // 打開搜索／背包／地圖時改成以角色為中心。用「慢慢靠過去」的方式移動，畫面不會突然跳動
  const busy = ui.loot || ui.bag || ui.map || wheel.open;   // 開投擲物圓盤時鏡頭也回到角色中心
  const look = .25 + .2 * p.adsK;        // 瞄準時畫面往滑鼠方向多看出去一點（像拿望遠鏡）
  // 鏡頭可以超出地圖邊緣一點（超出的地方是黑的），讓地圖邊緣停在 UI 內側，角色和敵人不會被 UI 擋住
  const pad = uiPad();
  // 第 193 項：死亡（倒地）那一刻記下當時往滑鼠偏了多少，之後一直用這個固定值，不再跟著滑鼠
  if (R.down && !R.down.camOff) R.down.camOff = { x: (mouse.x - VW / 2) * look, y: (mouse.y - VH / 2) * look };
  const offX = R.down ? R.down.camOff.x : busy ? 0 : (mouse.x - VW / 2) * look;
  const offY = R.down ? R.down.camOff.y : busy ? 0 : (mouse.y - VH / 2) * look;
  // 第 207 項：再多讓鏡頭往牆外看一點（OUT_VIEW），看得到牆外延續的景色
  const tx = clamp(p.x - VW / 2 + offX, -pad.l - OUT_VIEW, M.w * TILE - VW + pad.r + OUT_VIEW);
  const ty = clamp(p.y - VH / 2 + offY, -pad.t - OUT_VIEW, M.h * TILE - VH + pad.b + OUT_VIEW);
  const k = R.camReady ? 1 - Math.exp(-frameDt * (busy ? 6 : 12)) : 1;   // 剛進地圖時直接對準
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; R.camReady = true;
  const sx = (Math.random() - .5) * R.shake, sy = (Math.random() - .5) * R.shake;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(-Math.round(cam.x + sx), -Math.round(cam.y + sy));
  const inBase = !!(p.fl && p.fl.basement);                  // 第 157 項：在地下室——地面上的東西全部看不到（只畫地下室）
  if (!inBase) {
  if (M.outCv === undefined) M.outCv = renderOutside(M);     // 第 207 項：牆外的景色（第一次用到才畫）
  ctx.drawImage(M.outCv, -OUT_B * TILE, -OUT_B * TILE);
  ctx.drawImage(M.canvas, 0, 0);
  drawClocks(null);                                          // 一樓牆上的時鐘：指針照遊戲時間（第 159 項）
  drawDeco();                                               // 雜草、小花、落葉（隨風搖擺，畫在角色下面）
  drawFountainSpray();                                       // 噴水池的水花
  drawHatchDoors();                                          // 地下室出口的門（會關上）
  drawPoliceLights();                                        // 警車車頂還在閃的警示燈（第 157 項）
  for (const d of R.decals) { ctx.fillStyle = d.c || '#5c1414'; ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 2); }   // 血跡、焦痕
  }

  // 撤離點：綠色光圈（沒有箭頭和距離提示，要自己找；在視線外會被黑暗蓋住）
  const tm = performance.now() / 1000;
  if (!inBase) for (const x of M.extracts) {
    if (x.hatch) continue;                                   // 地下室出口沒有綠圈（靠近按 E）
    ctx.fillStyle = 'rgba(80,255,120,.12)'; ctx.beginPath(); ctx.arc(x.x, x.y, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#6dff8f';
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + tm * .8; ctx.fillRect(Math.round(x.x + Math.cos(a) * 24), Math.round(x.y + Math.sin(a) * 24), 2, 2); }
    // 第 130 項：中央的綠色信號燈（一閃一閃，地上的綠光跟著亮暗）
    const on = (tm * 2.2 | 0) % 2 === 0, bx = Math.round(x.x), by = Math.round(x.y);
    if (on) { ctx.fillStyle = 'rgba(80,255,120,.22)'; ctx.beginPath(); ctx.arc(bx, by, 14, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(bx - 3, by + 2, 7, 2);           // 影子
    ctx.fillStyle = '#4a4a50'; ctx.fillRect(bx - 4, by - 3, 8, 6); ctx.fillRect(bx - 3, by - 7, 6, 5);   // 第 168 項：深灰色描邊（可以穿過）
    ctx.fillStyle = '#2a2c30'; ctx.fillRect(bx - 3, by - 2, 6, 4); ctx.fillStyle = '#4a4e54'; ctx.fillRect(bx - 3, by - 2, 6, 1);   // 底座
    ctx.fillStyle = on ? '#b8ffc8' : '#2a7a40'; ctx.fillRect(bx - 2, by - 6, 4, 4);  // 燈
    if (on) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 1, by - 5, 1, 1); }
  }
  const near = (ui.loot || ui.bag) ? null : nearestContainer();
  if (!inBase) {
    for (const c of M.containers) drawContainer(c, c === near);
    drawDrops(null);                                         // 地面上丟的道具
    drawThrowables();
  }
  const seen = R.enemies.filter(e => enemyVisible(e, p));   // 只畫看得到的敵人
  // 先畫地面上的怪物（在二樓時，樓梯間裡一樓的怪物要畫在二樓上面，不然會被蓋住）
  for (const e of seen) if (!e.fl && !(p.fl && wellOf(e.x, e.y, p.fl))) drawEnemy(e);
  if (p.fl) {                                                // 在二樓：把這一層蓋在建築上面（一樓的東西被蓋住），再畫二樓的箱子、道具、怪物
    const b = p.fl; if (!b.up.cv) b.up.cv = b.basement ? makeBasementCanvas(b) : makeUpperCanvas(b);
    ctx.drawImage(b.up.cv, b.x * TILE, b.y * TILE);
    drawClocks(b);                                           // 二樓牆上的時鐘
    for (const c of b.up.containers) drawContainer(c, c === near);
    drawDrops(b);
    drawThrowables(b);                                       // 二樓的投擲物、香蕉皮
    for (const e of seen) if (!e.fl && wellOf(e.x, e.y, p.fl)) drawEnemy(e);   // 從樓梯走上來的（還在一樓那段；只算這一層的樓梯，第 172 項）
    for (const e of seen) if (e.fl) drawEnemy(e);
  } else for (const e of seen) if (e.fl) drawEnemy(e);       // 在一樓：從二樓樓梯走下來的怪物
  drawPlayer(p);
  drawFurnOver([p, ...seen], p.fl || null);                  // 站在鐵網、貨架、拒馬、上下鋪後面的角色：家具蓋在上面（第 163、166 項）
  if (p.fl) drawBoxesFront([p, ...seen], p.fl.up.containers, near);   // 第 189 項：二樓、地下室也一樣
  if (!inBase) {
    drawCarsOver([p, ...seen]);                              // 站在車子後面（北邊）的角色：車子蓋在上面
    drawLampsOver([p, ...seen]);                             // 站在路燈後面的角色：路燈蓋在上面（第 151 項）
    if (!p.fl) drawBoxesFront([p, ...seen], M.containers, near);   // 第 189 項（在二樓時不畫一樓的箱子）：箱子在高物件「前面」（南邊）時，物件再蓋一次之後把箱子補畫回上面
    drawLampBulbs();                                         // 晚上：不亮的燈泡變灰、亮的燈泡更亮
    drawParkArches(p);                                       // 第 199 項：公園拱門的名牌蓋在角色上面（從底下走過去）
    drawCanopies(seen.filter(e => !e.fl));                   // 大樹的樹冠蓋在角色上面（樹冠不會蓋到建築，在二樓時也照樣畫）
  }
  const ox = Math.round(cam.x + sx), oy = Math.round(cam.y + sy), vis = visionPoly(p);   // 視線範圍：屋頂和黑暗層共用
  if (!inBase) drawRoofs(p, false, vis, ox, oy);
  drawFx();
  ctx.restore();

  ctx.save(); ctx.translate(-ox, -oy);
  const roofMask = inBase ? null : drawRoofs(p, true, vis, ox, oy);   // 看得到的房子，屋頂要亮（黑暗層照這張圖的形狀挖洞）
  // 站在建築「前面」（南邊）的角色、怪物、地上的道具：頭會伸進建築最下面那一排，要重畫在屋頂上面，不然會被屋頂蓋住
  if (!inBase) drawLampsOverRoof(lampsInFrontOfRoof(), [p, ...seen], () => {   // 第 200 項：建築下緣的路燈蓋在屋頂上面
    for (const d of R.drops || []) if (inFrontOfRoof(d, 12)) drawDrop(d);
    for (const e of seen) if (inFrontOfRoof(e, RACC[e.type].tall + 2)) drawEnemy(e);
    if (inFrontOfRoof(p, 20)) drawPlayer(p);
  });
  ctx.restore();
  drawLabels(ox, oy);                                        // 建築招牌：清楚的字＋黑框（在黑暗層下面，一樣會變暗）
  drawFog(p, ox, oy, vis, roofMask);
  if (!inBase) drawExtractSmoke(fctx, ox, oy);               // 撤離點的綠色信號煙：畫在黑暗上面，遠遠的也看得到
  // 準心和閃光畫在黑暗層上面（才不會被變暗）
  // 第 180、191 項：搜索容器、打開背包、看地圖時照樣畫準星、換彈圈、補血圈（畫在介面視窗下面：滑鼠移到視窗上時被擋住，改用一般的滑鼠箭頭）
  //   只有長按 G 的投擲物圓盤打開時不畫（圓盤本身就是用滑鼠選）
  if (!wheel.open) drawCrosshair(p, fctx);
  drawWheel(fctx);
  if (R.flash > 0) { fctx.fillStyle = `rgba(255,255,255,${Math.min(1, R.flash * 1.2)})`; fctx.fillRect(0, 0, VW, VH); }   // 被自己的閃光彈閃到
}
// ---- 地標文字（第 132 項）：畫在一張「高解析度」的文字圖層上（在遊戲畫面和黑暗層中間），字很清楚；不要黑底，字本身加黑色外框 ----
// 一樣會被黑暗層蓋住變暗；屋頂淡出（走進屋內）時招牌也一起淡出
const labelEl = $('labels'), lbx = labelEl.getContext('2d');
function labelLayer() {                                     // 清空文字圖層，之後用遊戲座標畫
  const S = Math.max(1, labelEl.clientWidth * (window.devicePixelRatio || 1) / VW);
  const Wp = Math.round(VW * S), Hp = Math.round(VH * S);
  if (labelEl.width !== Wp || labelEl.height !== Hp) { labelEl.width = Wp; labelEl.height = Hp; }
  lbx.setTransform(1, 0, 0, 1, 0, 0); lbx.globalAlpha = 1; lbx.clearRect(0, 0, Wp, Hp); lbx.setTransform(S, 0, 0, S, 0, 0);
}
function labelText(text, x, y, col, size = 14, alpha = 1, align = 'center') {  // 黑框白字（顏色）；align＝x 是字的中間或左邊
  lbx.globalAlpha = alpha; lbx.font = `bold ${size}px "Microsoft JhengHei", "PingFang TC", sans-serif`; lbx.textAlign = align;
  lbx.lineJoin = 'round'; lbx.lineWidth = 3; lbx.strokeStyle = '#0a0a0c'; lbx.strokeText(text, x, y);
  lbx.fillStyle = col; lbx.fillText(text, x, y); lbx.globalAlpha = 1;
}
function drawLabels(ox, oy) {                               // 出擊時：建築屋頂上的招牌
  labelLayer();
  if (player && player.fl) return;                          // 在二樓：看不到別棟的屋頂招牌（照舊）
  for (const b of M.buildings || []) {
    if (!b.label) continue;
    // 第 188 項：靠近建築就讓招牌淡出——看玩家到「建築邊緣」的距離：6 格以上完整、6 → 2 格越來越淡、2 格內消失；約 0.3 秒慢慢追上（不會一閃一閃）
    const ex = Math.max(b.x * TILE - player.x, 0, player.x - (b.x + b.w) * TILE), ey = Math.max(b.y * TILE - player.y, 0, player.y - (b.y + b.h) * TILE);
    const LBL_FAR = 6 * TILE, LBL_NEAR = 2 * TILE, want = clamp((Math.hypot(ex, ey) - LBL_NEAR) / (LBL_FAR - LBL_NEAR), 0, 1);
    b.lblA = b.lblA == null ? want : b.lblA + (want - b.lblA) * (1 - Math.exp(-frameDt * 10));
    const a = b.alpha * b.lblA;
    if (a < .02) continue;
    const S = signRect({ ...b, h: b.h - facadeH(b) }), sx = b.x * TILE + S.x + S.w / 2 - ox, sy = b.y * TILE + S.y + 15 - oy;
    if (sx < -60 || sx > VW + 60 || sy < -30 || sy > VH + 30) continue;
    labelText(b.label, sx, sy, { market: '#ffd45a', shop: '#ff9a4a', police: '#7ab4ff', warehouse: '#d8d8c8' }[b.type] || '#9be8ff', 14, a);
  }
}
// ---- 撤離點的綠色信號煙（第 130 項）----
// 每個撤離點不斷冒出一團一團的煙：往上飄、被風吹斜、越飄越大越淡，大約飄到 5～6 格高才散掉
// 畫在黑暗層上面：在視線外也看得到煙（知道大概的方向），但撤離點本身還是在黑暗裡
function drawExtractSmoke(c, ox, oy) {
  if (!R.smoke) R.smoke = [];
  const dt = Math.min(.05, frameDt), t = performance.now() / 1000;
  for (const x of M.extracts) {
    if (x.hatch) continue;
    x.smokeT = (x.smokeT || 0) - dt;
    if (x.smokeT <= 0) { x.smokeT = .14; R.smoke.push({ x: x.x + rr(-2, 2), y: x.y - 6, vx: rr(3, 8), vy: rr(-24, -18), life: 0, max: rr(4.2, 5.2), r: rr(3, 4.5), ph: Math.random() * 6.28 }); }
  }
  for (const s of R.smoke) { s.life += dt; s.x += (s.vx + Math.sin(t * 1.3 + s.ph) * 4) * dt; s.y += s.vy * dt; s.vy *= 1 - dt * .15; }
  R.smoke = R.smoke.filter(s => s.life < s.max);
  for (const s of R.smoke) {
    const k = s.life / s.max, sx = s.x - ox, sy = s.y - oy, r = s.r + k * 9;
    if (sx < -30 || sy < -30 || sx > VW + 30 || sy > VH + 30) continue;
    const a = (k < .1 ? k / .1 : 1 - (k - .1) / .9) * .45;
    c.fillStyle = `rgba(${Math.round(110 + k * 60)},${Math.round(230 - k * 50)},${Math.round(140 + k * 30)},${a.toFixed(3)})`;   // 一開始綠色、慢慢變灰白
    c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
  }
}
// 敵人看不看得到：背後的看不到（身邊的小圓除外），隔著牆也看不到
// 樓層：同一層才看得到；在二樓時，可以從窗戶看到「外面空地上」的怪物（別棟建築裡面的看不到，被屋頂擋住）
const enemyVisible = (e, p) => {
  if (!nearFloor(e, p)) {
    if (!p.fl || e.fl || inFootprint(p.fl, e.x, e.y) || M.buildings.some(b => b !== p.fl && inFootprint(b, e.x, e.y))) return false;
  }
  const d = dist(e, p);
  if ((d < 14 && nearFloor(e, p)) || (d < VIEW && inCone(p, e.x, e.y) && los(p.x, p.y, e.x, e.y))) return true;
  // 晚上站在亮著的路燈下：就算超過視野距離，只要在前方扇形裡、沒被擋住，也看得到
  return !e.fl && underLamp(e) && inFront(p, e.x, e.y) && los(p.x, p.y, e.x, e.y);
};
const LAMP_R = 38;                                           // 路燈照亮的半徑（和黑暗層挖亮的範圍差不多）
function underLamp(e) {
  // 撤離點的綠光（第 138 項）：白天、晚上都算
  if ((M.extracts || []).some(x => !x.hatch && Math.hypot(x.x - e.x, x.y - e.y) < LAMP_R)) return true;
  if (!(nightK() > .3) || !M.lamps) return false;           // 路燈：白天、傍晚剛開始暗的時候不算
  if ((M.workLights || []).some(l => Math.hypot(l.x - e.x, l.y - e.y) < LAMP_R + 16)) return true;   // 第 173 項：檢查哨的照明燈下也看得到
  return M.lamps.some(l => Math.abs(l.x - e.x) < LAMP_R && Math.abs(l.y - e.y) < LAMP_R && Math.hypot(l.x - e.x, l.y - e.y) < LAMP_R && lampLevel(l) > .5);   // 不亮的、閃到暗的那一下：照不到
}
// 畫一隻敵人：浣熊本體、防暴盾、血條、護甲條、發現玩家時的驚嘆號
function drawEnemy(e) {
  drawMonster(e);
  if (e.type === 'riot' && e.armor > 0) drawShield(e);
  const top = monTop(e) - 4;
  if (e.hp < e.T.hp) { ctx.fillStyle = '#000'; ctx.fillRect(Math.round(e.x) - 8, top - 1, 16, 4); ctx.fillStyle = '#e04040'; ctx.fillRect(Math.round(e.x) - 7, top, Math.ceil(14 * e.hp / e.T.hp), 2); }
  if (e.T.armor && (e.armor < e.T.armor || e.hp < e.T.hp)) {   // 護甲條：在血條上面（淺藍色）
    ctx.fillStyle = '#000'; ctx.fillRect(Math.round(e.x) - 8, top - 5, 16, 4);
    ctx.fillStyle = '#8ac8f0'; ctx.fillRect(Math.round(e.x) - 7, top - 4, Math.ceil(14 * e.armor / e.T.armor), 2);
  }
  if (e.state === 'chase' && e.seeT > 0) { ctx.fillStyle = '#ff4040'; ctx.fillRect(Math.round(e.x), top - 7, 2, 4); ctx.fillRect(Math.round(e.x), top - 2, 2, 1); }   // 紅色驚嘆號
}
// 是不是站在某棟建築「前面」（南邊）、而且身體往上伸進了那棟建築的範圍：腳在建築下緣以下、頭在下緣以上
// tall：圖從腳往上有多高；屋頂已經淡出（自己在屋裡）的建築不算
// 第 200 項：放在建築下緣（南邊）的路燈，燈柱往上伸進建築最下面那一排 → 每一幀屋頂、外牆會蓋住燈柱
//   → 屋頂畫完之後，把這些路燈再畫一次蓋在屋頂上面（倒在地上的不用；晚上的燈泡亮暗也一起補）
//   ents：屋頂上面重畫的角色。角色站在路燈北邊、身體和路燈重疊時，路燈要再蓋回角色上面（和第 151 項一樣的判斷）
function lampsInFrontOfRoof() {
  return (M.lamps || []).filter(l => !lampBroken(l) && l.x > cam.x - 20 && l.x < cam.x + VW + 20 && l.y > cam.y - 10 && l.y - 30 < cam.y + VH &&
    (M.buildings || []).some(b => {
      if (b.alpha < .02) return false;
      const x0 = b.x * TILE - 13, x1 = (b.x + b.w) * TILE + 13, bottom = (b.y + b.h) * TILE;
      return l.x > x0 && l.x < x1 && l.y >= bottom - 2 && l.y - 30 < bottom;
    }));
}
// drawEnts：重畫屋頂前面角色的那一段（夾在「路燈」和「路燈再蓋一次」中間）
function drawLampsOverRoof(list, ents, drawEnts) {
  const draw = l => drawLamp(ctx, l, false);
  for (const l of list) draw(l);
  drawEnts();
  for (const l of list) if (ents.some(e => !e.fl && Math.abs(e.x - l.x) < 13 && e.y < l.y + 1 && e.y > l.y - 34)) draw(l);
  drawLampBulbs(list);
}
function inFrontOfRoof(ent, tall) {
  for (const b of M.buildings || []) {
    if (b.alpha < .02) continue;
    const x0 = b.x * TILE - 8, x1 = (b.x + b.w) * TILE + 8, bottom = (b.y + b.h) * TILE;
    if (ent.x > x0 && ent.x < x1 && ent.y >= bottom - 2 && ent.y - tall < bottom) return true;
  }
  return false;
}
// 香蕉皮、飛行中／落地的投擲物（飛行時有拋物線高度）
function drawThrowables(fl = null) {                       // fl：只畫這一層的（null＝地面）
  for (const pl of R.peels) {
    if ((pl.fl || null) !== fl) continue;
    const x = Math.round(pl.x), y = Math.round(pl.y);
    ctx.fillStyle = '#e8d040'; ctx.fillRect(x - 3, y, 7, 2); ctx.fillRect(x - 4, y - 1, 2, 2); ctx.fillRect(x + 3, y - 1, 2, 2);
    ctx.fillStyle = '#6a5a10'; ctx.fillRect(x, y - 1, 1, 1);
  }
  for (const g of R.throws) {
    if ((g.fl || null) !== fl) continue;
    const k = g.landed ? 1 : Math.min(1, g.t / g.dur), h = g.landed ? 0 : Math.sin(k * Math.PI) * 14;
    const x = Math.round(g.x), y = Math.round(g.y - h);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(Math.round(g.x) - 1, Math.round(g.y) + 1, 3, 1);
    ctx.fillStyle = g.id === 'grenade' ? '#3e5a2a' : g.id === 'flash' ? '#b8bcc4' : '#e8d040';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    if (g.landed && g.id !== 'banana' && (performance.now() / 120 | 0) % 2) { ctx.fillStyle = '#ff3030'; ctx.fillRect(x, y - 1, 1, 1); }
  }
}
// 角色本人＋耐力條（換彈進度改畫在準心上）
function drawPlayer(p) {
  if (R.down) { drawDowned(p); return; }   // 倒地
  if (p.rollT > 0) {                     // 翻滾中：縮成一團
    const x = Math.round(p.x), y = Math.round(p.y);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 6, y + 6, 13, 3);           // 縮成一團的小狐狸：橘色毛球＋白色尾巴尖轉來轉去
    ctx.fillStyle = ANIMAL.fox.ol; ctx.fillRect(x - 6, y - 5, 13, 12);
    ctx.fillStyle = ANIMAL.fox.fur; ctx.fillRect(x - 5, y - 4, 11, 10);
    ctx.fillStyle = ANIMAL.fox.belly; ctx.fillRect(x + (p.rollT * 40 % 2 < 1 ? -5 : 2), y + (p.rollT * 40 % 2 < 1 ? -4 : 2), 4, 4);
  } else {
    const w = curW();   // 手上拿的槍（畫出真正的樣子；空手就不畫）
    drawAnimal(p.x, p.y, p.aim, gunLen(w), ANIMAL.fox, Object.assign(anim(p), { gun: w ? w.id : null, reload: p.reloadT > 0 }));
  }
  if (p.stam < p.maxStam) {              // 耐力條：沒滿才顯示在角色下面
    const x = Math.round(p.x) - 8, y = Math.round(p.y) + 12;
    ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, 18, 4);
    ctx.fillStyle = p.exhausted ? '#d04040' : '#e8d040'; ctx.fillRect(x, y, Math.ceil(16 * p.stam / p.maxStam), 2);
  }
}
// 準心：開口大小 = 目前的散布範圍（離角色越遠張得越大）
// 換彈中：準心外圍有一圈藍色圓環，從正上方順時針填滿；霰彈槍是一格一格的圓弧（一格一發）
const CROSS_REF = 80;                  // 準心間距的參考距離（像素）
function drawCrosshair(p, c = ctx) {   // c：要畫在哪張畫布（出擊時畫在黑暗層上面）
  // 準心畫在「滑鼠＋後座力」的位置；滑鼠本身的位置留一個小灰點，看得出準心被推開多少
  const mx = Math.round(mouse.x + p.kx), my = Math.round(mouse.y + p.ky), w = curW();
  if (Math.hypot(p.kx, p.ky) > 3) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(Math.round(mouse.x), Math.round(mouse.y), 1, 1); }
  // 準心間距只看擴散角度、用固定的參考距離算（不管滑鼠放多遠，準心大小都一樣）；實際子彈的擴散不受影響
  const gap = w ? clamp(Math.round(Math.tan(currentSpread(p, WEAPONS[w.id])) * CROSS_REF), 2, 70) : 3;
  // 顏色：換彈中灰色；準心在敵人身上＝紅色（這時開槍會爆擊）；瞄準中黃色
  // 準心：4 條 2 像素寬、4 像素長的短線＋中間 2×2 的點；每一塊外面先畫一圈半透明黑框，在亮的地方也看得清楚
  const parts = [[mx - gap - 4, my, 4, 2], [mx + gap + 2, my, 4, 2], [mx, my - gap - 4, 2, 4], [mx, my + gap + 2, 2, 4], [mx, my, 2, 2]];
  c.fillStyle = 'rgba(0,0,0,.6)'; for (const [x, y, w2, h2] of parts) c.fillRect(x - 1, y - 1, w2 + 2, h2 + 2);
  c.fillStyle = p.reloadT > 0 ? '#888' : critTarget(p) ? '#ff4a3a' : p.ads ? '#ffe27a' : '#fff';
  for (const [x, y, w2, h2] of parts) c.fillRect(x, y, w2, h2);
  if (p.healT > 0 && p.healTotal) {                           // 使用醫療品：準心外圍一圈紅色，從正上方順時針填滿
    const r = 12, top = -Math.PI / 2, prog = 1 - p.healT / p.healTotal;
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(mx + 1, my + 1, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 2; c.strokeStyle = '#ff4a4a'; c.beginPath(); c.arc(mx + 1, my + 1, r, top, top + Math.PI * 2 * prog); c.stroke();
  }
  if (p.reloadT > 0 && w) {
    const W = WEAPONS[w.id], prog = 1 - p.reloadT / p.reloadTotal;
    const r = 12, top = -Math.PI / 2, full = Math.PI * 2;   // 圓圈大小固定，不跟著準心縮放
    const arc = (a0, a1, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(mx + 1, my + 1, r, a0, a1); c.stroke(); };
    arc(0, full, 'rgba(0,0,0,.6)', 4);                      // 底下的深色圓環（當作外框）
    if (W.single) {                                         // 霰彈槍：一格一發
      const seg = full / W.mag, pad = Math.min(.12, seg * .15);
      for (let i = 0; i < W.mag; i++) {
        const a0 = top + i * seg + pad, a1 = top + (i + 1) * seg - pad;
        if (i < w.mag) arc(a0, a1, '#4aa8ff', 2);           // 已經裝好的
        else if (i === w.mag) { arc(a0, a1, '#24384e', 2); arc(a0, a0 + (a1 - a0) * prog, '#4aa8ff', 2); }   // 正在裝的這格
        else arc(a0, a1, '#24384e', 2);                     // 還沒裝的
      }
    } else arc(top, top + full * prog, '#4aa8ff', 2);       // 一般槍：整圈慢慢填滿
  }
}
// 子彈、粒子、飄字
function drawFx() {
  for (const b of R.bullets) {
    const x = Math.round(b.x), y = Math.round(b.y);
    // 子彈（第 250 項：敵人也改成真正的子彈，沒有黏液彈、晶體碎片了）：一條細直線的「火光」（摩擦空氣發光）：前端接近白色 → 亮黃 → 橘色，外面一層淡淡的光暈
    // 用「發光疊加」的方式畫，在暗的地方也很醒目；沒有彈頭
    const sp = Math.hypot(b.vx, b.vy) || 1, L = clamp(sp * .022, 10, 14), ux = b.vx / sp, uy = b.vy / sp;
    const x0 = b.x - ux * L, y0 = b.y - uy * L;
    const stops = b.owner === 'p' ? [[0, '255,110,20,0'], [.5, '255,190,60,.85'], [1, '255,255,230,1']]
                : [[0, '255,80,30,0'], [.5, '255,150,60,.85'], [1, '255,230,190,1']];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const grad = a => { const g = ctx.createLinearGradient(x0, y0, b.x, b.y); for (const [k, c] of stops) { const p4 = c.split(','); g.addColorStop(k, `rgba(${p4[0]},${p4[1]},${p4[2]},${p4[3] * a})`); } return g; };
    ctx.strokeStyle = grad(.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(b.x, b.y); ctx.stroke();   // 光暈
    ctx.strokeStyle = grad(1); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(b.x, b.y); ctx.stroke();      // 火光本體
    ctx.restore();
  }
  for (const q of R.particles) {   // life0：會慢慢變淡的粒子；glow：碎片特效（第 252、253 項）
    const t = q.life0 ? Math.max(0, q.life / q.life0) : 1;   // 1＝剛出生 → 0＝快消失
    if (q.life0) ctx.globalAlpha = q.glow ? .5 + .5 * t : t * .85;   // 碎片特效消失前還保有 50% 的亮度
    const px = Math.round(q.x), py = Math.round(q.y);
    if (q.glow) {   // 每塊碎片周圍一圈很小的黃色光暈（半徑大約 4 格），跟著碎片一起慢慢變暗
      const gx = px + q.s / 2, gy = py + q.s / 2, gr = q.s + 3, a0 = ctx.globalAlpha;
      const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, 'rgba(255,200,110,' + (.07 + .21 * t) + ')'); gg.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gg; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a0;
    }
    ctx.fillStyle = q.col; ctx.fillRect(px, py, q.s, q.s);
    if (q.glow && t > 0) { ctx.globalAlpha *= .7 * t; ctx.fillStyle = '#ffd98a'; ctx.fillRect(px, py, q.s, q.s); }   // 剛飛出來時偏黃、比較亮（像火光），慢慢變回灰色
    if (q.life0) ctx.globalAlpha = 1;
  }
  ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
  for (const f of R.floats) {            // 飄字（經驗值、滑倒）
    ctx.globalAlpha = Math.min(1, f.t * 2); ctx.fillStyle = '#000'; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
    ctx.fillStyle = f.col; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'start';
}

// 畫面中下方：上面一條血量（HP、等級），下面是裝備列
//   [1][2] 武器（目前拿的那把亮黃框）、[G] 投擲物、[Q] 醫療品；背包不顯示
// 內容沒變就不重畫（每一幀都改 HTML 太浪費）
let equipHTMLCache = '';
function updateEquipBar() {
  const p = player, bar = $('equipBar');
  bar.classList.toggle('hidden', anyUI());
  const slot = (key, it, ic, name, count, o = {}) => `<div class="eq${o.cur ? ' cur' : ''}${it ? '' : ' empty'}"><span class="k">${key}</span>`
    + (it ? `<span class="ic">${ic}</span><span class="nm">${name}</span><span class="ct${o.warn ? ' warn' : ''}">${count}</span>` : `<span class="nm">${o.emptyText || '空'}</span>`) + `</div>`;
  let h = '';
  p.weapons.forEach((w, i) => {
    if (!w) { h += slot(i + 1, null); return; }
    const W = WEAPONS[w.id], reserve = R.free ? '∞' : countOf(p.bag, W.ammo), isCur = p.cur === i;
    const ct = isCur && p.reloadT > 0 ? '換彈中…' : `${w.mag}/${W.mag}｜${reserve}`;
    h += slot(i + 1, w, iconHTML(w.id), ITEMS[w.id].name, ct, { cur: isCur, warn: w.mag === 0 });
  });
  const th = p.throwSel, thN = th ? (R.free && inRange() ? '∞' : countOf(p.bag, th)) : 0;
  h += slot('G', th, th && ICON[th], th && ITEMS[th].name, `×${thN}`, { warn: thN === 0, emptyText: '投擲物' });
  h += slot('Q', p.med, p.med && iconHTML(p.med.id), p.med && ITEMS[p.med.id].name, p.med && (p.healT > 0 ? '治療中…' : `×${p.med.n}`), { emptyText: '醫療品' });
  const hp = Math.max(0, Math.ceil(p.hp)), pct = Math.max(0, p.hp / p.maxhp * 100);
  h = `<div class="hpRow"><span>${p.burn > 0 ? '🧪 ' : ''}HP ${hp} / ${p.maxhp}</span><div class="hpBar"><div class="hpFill${pct < 30 ? ' low' : ''}" style="width:${pct.toFixed(1)}%"></div></div>`
    + `<span style="color:#9be8ff">Lv${levelInfo(save.xp).lv}</span></div><div class="slots">${h}</div>`;
  if (h !== equipHTMLCache) { bar.innerHTML = h; equipHTMLCache = h; }
}
// 畫面右上角、背包、提示文字
function updateHUD() {
  const p = player, w = curW();
  $('timer').textContent = clockText(save.clock);            // 遊戲裡的時間（時段＋幾點幾分）；探索沒有時間限制
  const bv = [...p.weapons.filter(Boolean), ...p.bag.filter(Boolean)].reduce((s, it) => s + itemValue(it), 0);
  $('bagInfo').textContent = `背包 ${used(p.bag)}/${bagCap()}　價值 $${bv}`;
  updateEquipBar();
  const c = nearestContainer();
  const dr = nearestDrop(), drCloser = dr && (!c || Math.hypot(dr.x - p.x, dr.y - p.y) < dist(c, p));
  $('prompt').textContent = p.healT > 0 ? ''                 // 治療中：看準心上的紅色圓圈（不再顯示文字）
    : ui.loot || ui.bag ? '' : drCloser ? `[E] 撿起${ITEMS[dr.it.id].name}${dr.it.n > 1 ? ' ×' + dr.it.n : ''}` : c ? `[E] 搜索${c.name}`
    : R.pry ? `撬開牢門中… ${Math.min(99, R.pry.t / PRY_TIME * 100 | 0)}%（放開 E 會中斷）` : nearLockedDoor() ? '[按住 E] 撬開牢門（會發出聲音）'
    : R.repair ? `🔧 修理路燈中… ${Math.min(99, R.repair.t / REPAIR_TIME * 100 | 0)}%（放開 E 會中斷）` : nearFaultyLamp() ? (hasWrench() ? '[按住 E] 修理故障路燈' : '這盞路燈故障了（需要扳手才能修）')
    : nearHatch() && !R.hatchAsk ? '[E] 回到地下室（撤離）' : '';
  updatePry(Math.min(.05, frameDt));                          // 第 157 項：撬牢門
  updateRepair(Math.min(.05, frameDt));                       // 第 219 項：修路燈
  updateVisit();                                              // 第 221 項：探索警察局（走進房間就打勾）
  if (ui.loot && keys.KeyF) {                                 // 第 181 項：按住 F → 每 0.15 秒拿下一個，拿不到就停
    R.fHold = (R.fHold || 0) + Math.min(.05, frameDt);
    if (R.fHold >= .15) { R.fHold = 0; if (!lootTakeNext()) keys.KeyF = false; }
  }
  const [ex, ed] = nearestExtract();
  // 撤離倒數用畫面中央的大字；平常的撤離提示放在左上角的目標清單（小字）
  $('extract').textContent = R.extT > 0 ? `撤離中… ${(extractTime() - R.extT).toFixed(1)} 秒（不要離開綠圈）` : '';
  $('objExtract').textContent = (p.fl ? (p.fl.basement ? '⬇ 地下室　' : '🏢 二樓　') : '') + '🚩 撤離：' + (ex && ex.found ? '撤離點已標記在地圖上（M）' : '尋找撤離點（綠色光圈）');
  $('hurt').style.opacity = R.hurt;
  $('burnFx').style.opacity = p.burn > 0 ? (.45 + Math.sin(performance.now() / 90) * .15).toFixed(2) : 0;   // 著火：邊緣橘色閃爍
  const tk = curTask();
  $('taskInfo').textContent = !tk ? '' : `📋 ${tk.name}` + (tk.type === 'wip' ? '（製作中，回藏身處找浣熊跳過）' : tk.type === 'deliver' ? '（回藏身處交付）'
    : tk.type === 'killExtract' ? (save.task.prog >= tk.n ? '　擊殺完成 → 活著撤離' : `　擊殺 ${save.task.prog}/${tk.n}`)
    : tk.type === 'visitExtract' ? (visitedAll(tk) ? '　探索完成 → 活著撤離' : `　已探索 ${tk.places.filter((_, k) => visited(k)).length}/${tk.places.length}（${tk.places.filter((_, k) => !visited(k)).map(p => p[1]).join('、')}）`)
    : tk.type === 'repairExtract' ? (save.task.prog >= tk.n ? '　修理完成 → 活著撤離' : `　修好路燈 ${save.task.prog}/${tk.n}${countOf(p.bag, 'wrench') ? '' : '（沒帶扳手）'}`) : `　${save.task.prog}/${tk.n}`);
}

// 第 187 項：地圖的「底圖」（地面＋屋頂＋建築名稱＋圖例）只在大小改變時畫一次，存起來；每一幀只重畫會動的標記
const MAP_LEGEND_H = 26;
function mapBase(Wm, Hm) {
  if (M._mapBase && M._mapBase.width === Wm && M._mapBase.height === Hm + MAP_LEGEND_H) return M._mapBase;
  const cv = document.createElement('canvas'); cv.width = Wm; cv.height = Hm + MAP_LEGEND_H;
  const g = cv.getContext('2d'), s = Wm / M.canvas.width, T = TILE * s;
  g.imageSmoothingEnabled = false;
  g.drawImage(M.canvas, 0, 0, Wm, Hm);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, Wm, Hm);
  mapFadeForest(g, Wm, Hm);
  // 建築：畫成屋頂的顏色（看不到裡面的隔間、家具），外面一圈深色；門口畫成亮色的小缺口
  for (const b of M.buildings || []) {
    const x = b.x * T, y = b.y * T, w = b.w * T, h = b.h * T;
    g.fillStyle = '#0c0c0e'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = b.col || '#55595f'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, w, Math.max(1, T * .6));   // 屋頂上緣亮一點（看起來是一塊屋頂）
  }
  g.fillStyle = '#e8d8a8';
  for (const k of M.doors) {
    const [dx, dy] = k.split(',').map(Number);
    if (!(M.buildings || []).some(b => (dx === b.x || dx === b.x + b.w - 1 || dy === b.y || dy === b.y + b.h - 1) && dx >= b.x && dx < b.x + b.w && dy >= b.y && dy < b.y + b.h)) continue;
    g.fillRect(dx * T, dy * T, Math.max(2, T), Math.max(2, T));
  }
  // 主要建築的名稱（民房不標）：白字黑框，寫在建築中間
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const b of M.buildings || []) {
    if (!b.label) continue;
    g.font = 'bold 12px "Microsoft JhengHei", "PingFang TC", sans-serif';
    const cx = (b.x + b.w / 2) * T, cy = (b.y + b.h / 2) * T;
    g.lineWidth = 3; g.strokeStyle = '#0a0a0c'; g.strokeText(b.label, cx, cy);
    g.fillStyle = '#ffffff'; g.fillText(b.label, cx, cy);
  }
  // 圖例（地圖下面一排）
  const ly = Hm + MAP_LEGEND_H / 2 + 1;
  g.fillStyle = '#121216'; g.fillRect(0, Hm, Wm, MAP_LEGEND_H);
  g.font = '12px "Microsoft JhengHei", "PingFang TC", sans-serif'; g.textAlign = 'left';
  let lx = 8;
  const item = (draw, text) => { draw(lx, ly); lx += 16; g.fillStyle = '#d8d8d0'; g.fillText(text, lx, ly); lx += g.measureText(text).width + 14; };
  const box = (col, ch) => (x, y) => { g.fillStyle = col; g.fillRect(x - 1, y - 7, 14, 14); g.fillStyle = '#000'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(ch, x + 6, y + 1); g.font = '12px "Microsoft JhengHei", "PingFang TC", sans-serif'; g.textAlign = 'left'; };
  item((x, y) => mapArrow(g, x + 6, y, 0, 1), '你');
  item(box('#6dff8f', '出'), '撤離點');
  if (M.extracts.some(e => e.hatch)) item(box('#9be8ff', '回'), '地下室出口');
  item((x, y) => { g.fillStyle = '#ff5a4a'; for (const k of [0, 5, 10]) g.fillRect(x + k, y - 1, 3, 3); }, '封鎖線');
  item((x, y) => { g.fillStyle = '#6dff8f'; g.beginPath(); g.arc(x + 6, y, 4.5, 0, 7); g.fill(); }, '缺口');
  return (M._mapBase = cv);
}
// 第 224 項：地圖上小鎮外面的樹林越遠越暗，最後融進視窗的底色（看不出整張地圖是正方形）
// 小鎮範圍＝M.land；通往外面的馬路也算（撤離點在路的盡頭，要看得到）
function mapFadeForest(g, Wm, Hm) {
  if (!M.land) return;
  const w = M.w, h = M.h, d = new Int16Array(w * h).fill(-1), q = [];
  for (let i = 0; i < w * h; i++) if (M.land[i] || (M.zone[i] <= 1 && M.t[i] !== T_WALL)) { d[i] = 0; q.push(i); }   // 第 233 項：森林裡馬路旁的人行道也算
  for (let k = 0; k < q.length; k++) {                       // 一格一格往外算「離小鎮幾格」
    const i = q[k], x = i % w, y = i / w | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx; if (d[j] >= 0) continue;
      d[j] = d[i] + 1; q.push(j);
    }
  }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), img = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const a = Math.max(0, Math.min(1, (d[i] - 1.5) / 5));    // 離小鎮 2 格開始變暗，7 格以外全暗
    img.data[i * 4] = 0x19; img.data[i * 4 + 1] = 0x1a; img.data[i * 4 + 2] = 0x1e; img.data[i * 4 + 3] = Math.round(a * 255);
  }
  c.putImageData(img, 0, 0);
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(cv, 0, 0, Wm, Hm); g.restore();   // 放大時邊緣自動變柔和
}
// 自己的位置：黃色箭頭（指向瞄準的方向），k＝大小倍率
function mapArrow(g, x, y, ang, k = 1) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(8 * k, 0); g.lineTo(-6 * k, -5.5 * k); g.lineTo(-3 * k, 0); g.lineTo(-6 * k, 5.5 * k); g.closePath();
  g.lineWidth = 2; g.strokeStyle = '#1a1406'; g.stroke(); g.fillStyle = '#ffe27a'; g.fill();
  g.restore();
}
function drawMapWin() {
  const mc = $('mapCv');
  // 第 187 項：依遊戲畫面的大小縮放，整張放得進視窗（不會出現捲軸）；長的那一邊最多 560 像素
  const st = $('stage'), avail = Math.max(200, Math.min(560, st.clientHeight * .88 - 24 - 40 - MAP_LEGEND_H - 6, st.clientWidth * .9 - 28));
  const big = Math.max(M.w, M.h), Wm = Math.round(avail * M.w / big), Hm = Math.round(avail * M.h / big);
  if (mc.width !== Wm || mc.height !== Hm + MAP_LEGEND_H) { mc.width = Wm; mc.height = Hm + MAP_LEGEND_H; }
  $('mapWin').style.minWidth = '0';
  const g = mc.getContext('2d');
  g.imageSmoothingEnabled = false;
  const s = Wm / M.canvas.width;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.drawImage(mapBase(Wm, Hm), 0, 0);
  for (const x of M.extracts) if (x.found) { g.fillStyle = x.hatch ? '#9be8ff' : '#6dff8f'; g.fillRect(x.x * s - 9, x.y * s - 9, 18, 18); g.fillStyle = '#000'; g.font = 'bold 15px sans-serif'; g.fillText(x.hatch ? '回' : '出', x.x * s - 7.5, x.y * s + 6); }   // 撤離點（「回」＝原路返回的地下室出口）
  // 第 173 項：看過的封鎖線（紅色虛線）、看過的缺口（綠色小圓點）；背包裡有「封鎖區手繪地圖」就全部標出來
  const all = player.bag.some(it => it && it.id === 'barmap');
  if (!M.barTiles) { M.barTiles = []; for (let i = 0; i < M.w * M.h; i++) if (M.t[i] === T_FURN && (M.furn[i] === FURN.BARRICADE || M.furn[i] === FURN.JERSEY)) M.barTiles.push(i); }
  for (const i of M.barTiles) {
    if (!all && !(R.seenBar && R.seenBar.has(i))) continue;
    const tx = i % M.w, ty = i / M.w | 0; if ((tx + ty) % 2) continue;            // 隔一格畫一格 → 虛線
    g.fillStyle = '#ff5a4a'; g.fillRect(Math.round((tx * TILE + 8) * s) - 1, Math.round((ty * TILE + 8) * s) - 1, 3, 3);
  }
  (M.gapTracks || []).forEach((gp, k) => {
    if (!all && !(R.seenGap && R.seenGap.has(k))) return;
    const a = (gp.a0 + gp.n / 2) * TILE, c = (gp.c0 + RW / 2) * TILE, gx = (gp.V ? c : a) * s, gy = (gp.V ? a : c) * s;
    g.fillStyle = '#0a2a10'; g.beginPath(); g.arc(gx, gy, 6, 0, 7); g.fill();
    g.fillStyle = '#6dff8f'; g.beginPath(); g.arc(gx, gy, 4.5, 0, 7); g.fill();
  });
  if (all) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = 'bold 13px sans-serif'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText('🗺️ 封鎖區手繪地圖：已標出所有封鎖線和缺口', 8, Hm - 10); g.fillStyle = '#ffe9b0'; g.fillText('🗺️ 封鎖區手繪地圖：已標出所有封鎖線和缺口', 8, Hm - 10); }
  // 自己：一閃一閃的光圈＋黃色箭頭（指向瞄準的方向）
  const t = performance.now() / 1000, pr = 7 + (t * 1.4 % 1) * 10;
  g.strokeStyle = `rgba(255,226,122,${(1 - (t * 1.4 % 1)) * .9})`; g.lineWidth = 2; g.beginPath(); g.arc(player.x * s, player.y * s, pr, 0, 7); g.stroke();
  mapArrow(g, player.x * s, player.y * s, player.aim || 0, 1.1);
}
// 第 173 項：記住看過的封鎖線、缺口（每 10 幀檢查一次：在視線距離內、沒被擋住）
// 第 5 步：畫完畫面後由主迴圈呼叫（原本夾在 draw 裡）。用到這一幀 draw 算好的鏡頭位置（cam）和 FRAME
function updateRaidVisuals() {
  updateSeenBarriers();                                      // 第 173 項：記住看過的封鎖線、缺口（地圖上會畫出來）
  updateLampSparks();                                        // 第 155 項：電火花（暫停時不動）
}
function updateSeenBarriers() {
  if (!M || !M.gapTracks || (FRAME % 10)) return;
  if (!M.barTiles) { M.barTiles = []; for (let i = 0; i < M.w * M.h; i++) if (M.t[i] === T_FURN && (M.furn[i] === FURN.BARRICADE || M.furn[i] === FURN.JERSEY)) M.barTiles.push(i); }
  R.seenBar = R.seenBar || new Set(); R.seenGap = R.seenGap || new Set();
  const p = player, RANGE = 150; if (p.fl && p.fl.basement) return;
  withFloor(p.fl, () => {                                  // 從玩家所在的樓層看
    for (const i of M.barTiles) {
      if (R.seenBar.has(i)) continue;
      const x = (i % M.w) * TILE + 8, y = (i / M.w | 0) * TILE + 8;
      if (Math.abs(x - p.x) > RANGE || Math.abs(y - p.y) > RANGE || Math.hypot(x - p.x, y - p.y) > RANGE) continue;
      if (los(p.x, p.y, x, y)) R.seenBar.add(i);
    }
    M.gapTracks.forEach((gp, k) => {
      if (R.seenGap.has(k)) return;
      const a = (gp.a0 + gp.n / 2) * TILE, c = (gp.c0 + RW / 2) * TILE, x = gp.V ? c : a, y = gp.V ? a : c;
      if (Math.hypot(x - p.x, y - p.y) < RANGE && los(p.x, p.y, x, y)) R.seenGap.add(k);
    });
  });
}

