'use strict';
// ===== 9. 輸入與主迴圈 =====
// （keys、mouse 的宣告在第 6 步搬到 02b_state.js）
addEventListener('keydown', e => {
  if (state !== 'raid' && state !== 'hideout') return;
  if (['Tab', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (TR || LOAD) return;                                  // 轉場、讀取畫面中不能操作
  if (state === 'hideout') { homeKey(e.code); return; }   // 藏身處的按鍵另外處理
  if (R && R.down) return;                                 // 倒地中不能操作
  // 第 180、190 項：野外打開任何介面（容器、背包、地圖、右鍵選單、拆分視窗、地下室出口的確認框）時，
  //   WASD → 關掉並移動（這一下照樣算移動）；空白鍵 → 關掉並翻滾；G → 關掉並丟投擲物（長按開圓盤）
  //   Q 補血、R 換彈、1／2 切換武器 → 直接做，介面留著
  if ((ui.loot || ui.bag || ui.map || R.hatchAsk) && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyG'].includes(e.code)) {
    closeWindows(); if (R.hatchAsk) hatchAsk(false);
    if (e.code === 'Space') startRoll(); else if (e.code === 'KeyG') wheelKeyDown();
    return;
  }
  if (ui.loot && e.code === 'KeyF') { lootTakeNext(); R.fHold = -.25; return; }   // 第 181 項：F 依序拿一個（按住：0.25 秒後開始連續拿）
  if (e.code === 'Escape') closeWindows();
  else if (e.code === 'KeyE') {
    if (ui.loot) closeWindows();
    else {                                                   // 地上的道具比容器近 → 直接撿起來；不然打開容器
      const c = nearestContainer(), d = nearestDrop();
      if (d && (!c || Math.hypot(d.x - player.x, d.y - player.y) < dist(c, player))) pickUpDrop(d);
      else if (c) openLoot(c);
      else if (startPry()) { }                                // 地下室鎖住的牢門：按住 E 撬開（第 157 項）
      else if (startRepair()) { }                             // 第 219 項：故障路燈：按住 E 用扳手修理
      else if (nearHatch()) hatchAsk(!R.hatchAsk);            // 地下室出口：打開／關掉確認框
    }
  }
  else if (e.code === 'Tab') { const open = ui.bag; closeWindows(); if (!open) { ui.bag = true; show('rightPanel'); refreshPanels(); } }
  else if (e.code === 'KeyM') { const open = ui.map; closeWindows(); if (!open) { ui.map = true; $('mapWin').classList.remove('hidden'); $('toasts').style.visibility = 'hidden'; drawMapWin(); } }   // 第 187 項：地圖打開時先藏起畫面上的提示文字
  else if (e.code === 'KeyR') startReload();                 // 搜刮、開背包、看地圖的時候也可以換彈（第 190 項：地圖也可以）
  else if (e.code === 'KeyQ') startHeal();                   // 第 190 項：介面開著也可以補血、切換武器（介面留著）
  else if (e.code === 'Digit1' || e.code === 'Digit2') { switchWeapon(e.code === 'Digit1' ? 0 : 1); if (ui.bag || ui.loot) refreshPanels(); }
  else if (ui.loot || ui.bag || ui.map) return;
  else if (e.code === 'Space') startRoll();
  else if (e.code === 'KeyG') wheelKeyDown();     // 短按 G 丟、長按 G 開投擲物圓盤
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyG' && (state === 'raid' || state === 'hideout')) wheelKeyUp();
});
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; mouse.rdown = false; wheelCancel(); });
addEventListener('mousemove', e => {   // 把滑鼠在螢幕上的位置換算成遊戲畫面（480x270）裡的位置
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  mouse.x = (e.clientX - r.left) / r.width * VW; mouse.y = (e.clientY - r.top) / r.height * VH;
});
cv.addEventListener('mousedown', e => {
  if (TR || LOAD) return;                                  // 轉場、讀取畫面中不能開槍
  // 第 180、190 項：在介面視窗外面（遊戲畫面上）按左鍵 → 關掉介面，這一下直接開槍；按右鍵 → 關掉並開始瞄準
  //   （背包、地圖、右鍵選單、確認框本身是另外的視窗，在它們上面按不會走到這裡）
  if ((e.button === 0 || e.button === 2) && state === 'raid' && (ui.loot || ui.bag || ui.map || R.hatchAsk)) { closeWindows(); if (R.hatchAsk) hatchAsk(false); }
  if (e.button === 0) { mouse.down = true; mouse.fresh = true; audio(); }
  if (e.button === 2) mouse.rdown = true;                 // 右鍵按住＝瞄準
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; if (e.button === 2) mouse.rdown = false; });
addEventListener('contextmenu', e => { if (state === 'raid' || e.target === cv) e.preventDefault(); });   // 在遊戲畫面上按右鍵，不要跳出瀏覽器選單

function resize() {   // 畫面放大成整數倍，像素才會方正清楚
  let s = Math.min(innerWidth / VW, innerHeight / VH);
  if (s >= 2) s = Math.floor(s);
  $('stage').style.width = VW * s + 'px'; $('stage').style.height = VH * s + 'px';
}
addEventListener('resize', resize); resize();

let last = performance.now(), frameDt = 1 / 60;   // frameDt：這一幀經過的時間（鏡頭、屋頂淡出用）
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; frameDt = dt;
  // 時鐘：在藏身處、出擊中都在走（現實 1 秒＝遊戲 1 分鐘）；轉場中、標題畫面不走
  if ((state === 'raid' || state === 'hideout') && !TR && !LOAD && save) save.clock = (save.clock + dt) % 1440;
  // 轉場中（TR）：只畫畫面、遊戲暫停（敵人不動、時間不走、不會受傷）
  // 剛進野外：角色從地下室出口走出來（轉場打開的時候，約 0.5 秒）；走完才能操作
  if (state === 'raid' && player && player.intro) {
    const I = player.intro; I.t += dt;
    const k = TR ? clamp((I.t - .15) / .5, 0, 1) : 1;
    player.y = I.y0 + (I.y1 - I.y0) * k;
    if (k >= 1) player.intro = null;
  }
  if (state === 'raid') {
    if (R.down) updateDown(dt);                              // 倒地動畫中：不能操作，敵人停下來
    else if (!TR && !(player && player.intro)) update(dt);
    if (state === 'raid') { draw(); updateRaidVisuals(); drawDownFx(); updateHUD(); if (ui.map) drawMapWin(); }   // 第 187 項：地圖打開時每一幀重畫（自己的位置即時更新）
  } else if (state === 'hideout') { if (!TR && !LOAD) updateHome(dt); drawHome(); updateHomeHUD(); }
  drawIris(dt);
  requestAnimationFrame(loop);
}
showScreen('title');            // 一打開先到標題畫面（選存檔）
requestAnimationFrame(loop);
