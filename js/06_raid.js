'use strict';
// ===== 5. 出擊（戰鬥）的邏輯 =====
// （state、R、M、player、ui、FLOOR 的宣告在第 6 步搬到 02b_state.js）
const inPoliceArea = (px, py) => (M.policeArea || []).some(([a, b, c, d]) => px >= a * TILE && px <= (c + 1) * TILE && py >= b * TILE && py <= (d + 1) * TILE);
function tileAt(px, py) { return tileT(Math.floor(px / TILE), Math.floor(py / TILE)); }
function tileT(tx, ty) {
  if (FLOOR) {
    const b = FLOOR;
    if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return b.up.t[(ty - b.y) * b.w + tx - b.x];
    return b.basement ? T_WALL : T_AIR;                      // 地下室外面是土（實心的牆）；二樓外面是半空中
  }
  if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return T_WALL;
  return M.t[ty * M.w + tx];
}
const sameFloor = (a, b) => (a.fl || null) === (b.fl || null);
const inFootprint = (b, x, y) => x >= b.x * TILE && x < (b.x + b.w) * TILE && y >= b.y * TILE && y < (b.y + b.h) * TILE;
// 角色是一個方塊，檢查四個角有沒有碰到牆
const hitsWall = (x, y, r) => solidMove(tileAt(x - r, y - r)) || solidMove(tileAt(x + r, y - r)) || solidMove(tileAt(x - r, y + r)) || solidMove(tileAt(x + r, y + r)) || railHit(x, y, r);
// ---- 樓梯間的扶手 ----
// 樓梯間（平台＋兩段樓梯）的左、右、上三邊有扶手／矮牆：只能從下面的兩個樓梯口進出，不能從側面踩上去
// 扶手是「格子的邊」，不是一整格，所以另外判斷：角色的方塊跨過那條邊就算撞到
function rails() {
  if (!M.rails) M.rails = allWells().map(b => {
    const { c0, r0 } = b.up.well;
    return { b, X0: c0 * TILE, X1: (c0 + 5) * TILE, Y0: r0 * TILE, Y1: (r0 + 4) * TILE };   // 平台那一排＋三排樓梯
  });
  return M.rails;
}
function railHit(x, y, r) {
  for (const k of rails()) {
    if (FLOOR && FLOOR !== k.b && (FLOOR.basement || k.b.basement)) continue;   // 往地下室的扶手只在一樓、地下室；二樓的扶手不在地下室（第 157 項）
    const vy = y + r > k.Y0 && y - r < k.Y1, vx = x + r > k.X0 && x - r < k.X1;
    if (vy && ((x - r < k.X0 && x + r > k.X0) || (x - r < k.X1 && x + r > k.X1))) return true;   // 左、右兩邊
    if (vx && y - r < k.Y0 && y + r > k.Y0) return true;                                         // 上面那一邊
  }
  return false;
}
// 子彈從 (x0,y0) 飛到 (x1,y1) 有沒有穿過扶手（第 122 項之後扶手不擋子彈，這個函式目前沒用到，先留著）
function railCross(x0, y0, x1, y1) {
  for (const k of rails()) {
    for (const X of [k.X0, k.X1]) if ((x0 < X) !== (x1 < X)) { const y = y0 + (y1 - y0) * (X - x0) / (x1 - x0); if (y > k.Y0 && y < k.Y1) return true; }
    if ((y0 < k.Y0) !== (y1 < k.Y0)) { const x = x0 + (x1 - x0) * (k.Y0 - y0) / (y1 - y0); if (x > k.X0 && x < k.X1) return true; }
  }
  return false;
}
function moveEnt(e, dx, dy) {          // 先動 X 再動 Y，碰牆就退回 → 可以沿著牆滑動
  if (!FLOOR && M && M.trees && tileAt(e.x, e.y) === T_BUSH) { dx *= .6; dy *= .6; }   // 在灌木叢裡走比較慢
  if (dx) { e.x += dx; if (hitsWall(e.x, e.y, e.r)) { e.x -= dx; if (!dy) cornerSlide(e, 'y', dx); } }
  if (dy) { e.y += dy; if (hitsWall(e.x, e.y, e.r)) { e.y -= dy; if (!dx) cornerSlide(e, 'x', dy); } }
}
// 轉角滑順：只往一個方向走卻撞到障礙物的「邊角」時，看旁邊幾個像素是不是就能過去，
// 是的話就往那邊滑一點點，不會卡在樹或牆的角落
function cornerSlide(e, axis, d) {
  for (let k = 1; k <= 7; k++) for (const s of [1, -1]) {
    const ox = axis === 'x' ? s * k : 0, oy = axis === 'y' ? s * k : 0;
    const fx = e.x + ox + (axis === 'y' ? d : 0), fy = e.y + oy + (axis === 'x' ? d : 0);
    if (!hitsWall(e.x + ox, e.y + oy, e.r) && !hitsWall(fx, fy, e.r)) {
      const step = Math.min(k, Math.abs(d) + .5);
      if (!hitsWall(e.x + (axis === 'x' ? s * step : 0), e.y + (axis === 'y' ? s * step : 0), e.r)) e[axis] += s * step;
      return;
    }
  }
}
// 視線檢查：從 A 到 B 每 4 像素檢查一次有沒有牆
function los(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
  for (let i = 1; i < n; i++) if (solidSight(tileAt(ax + (bx - ax) * i / n, ay + (by - ay) * i / n))) return false;
  return true;
}
function findOpen(far, from, outdoor) {   // outdoor：只找屋外（地面是泥土、草地、馬路，不是室內地板）
  for (let i = 0; i < 800; i++) {
    const x = rnd(M.w) * TILE + 8, y = rnd(M.h) * TILE + 8;
    if (hitsWall(x, y, 7)) continue;
    if (outdoor && i < 600 && M.t[Math.floor(y / TILE) * M.w + Math.floor(x / TILE)] !== T_G) continue;   // 試很多次都找不到才放寬
    if (from && dist({ x, y }, from) < far) continue;
    return { x, y };
  }
  return { x: M.spawn.x, y: M.spawn.y };
}

function makeEnemy(type, x, y) {
  const T = ENEMY[type];
  return { type, T, x, y, r: T.r, hp: T.hp, state: 'patrol', tx: x, ty: y, stuck: 0, cd: rr(.5, 1.5), burst: 0,
           seeT: 0, lostT: 0, lastX: x, lastY: y, flash: 0, aim: rr(0, 6.28), idleT: rr(0, 2), strafe: 1, alive: true,
           armor: T.armor || 0, home: { x, y },                 // armor 護甲（鎮暴浣熊）、home 守衛的位置
           fl: null, follow: null };                             // fl：在哪一層（null＝地面）；follow：正要走樓梯追玩家
}

// 建立角色（出擊和藏身處共用）。weapons 傳進來的陣列：藏身處直接用存檔的，出擊時用一份新的
function newPlayer(L, weapons, x, y) {
  const maxhp = 100 + save.fac.med * 20 + TL('hp') * 10;   // 醫療站和天賦會增加血量
  const maxStam = 150 + save.fac.gym * 25;                  // 健身器材增加耐力上限
  // r：碰撞半徑（角色圖放大 1.5 倍後，5 → 6）
  return { x, y, r: 6, hp: maxhp, maxhp, weapons, cur: weapons[0] ? 0 : (weapons[1] ? 1 : 0),
           pack: L.pack, throwSel: L.throwSel, med: L.med, bag: markFixedSlots(L.bag), cd: 0, reloadT: 0, reloadTotal: 1, healT: 0, aim: 0, moving: false, sprint: false,
           stam: maxStam, maxStam, stamRegen: 36 * (1 + save.fac.gym * .25), exhausted: false, restT: 0,   // 耐力（每秒回 36）
           rollT: 0, rollDx: 0, rollDy: 0, throwCd: 0,
           ads: false, adsK: 0, recoil: 0,     // 瞄準：有沒有在瞄、瞄到幾成（0~1）、後座力累積多少
           kx: 0, ky: 0, kSide: 1,              // 準心被後座力推開的位置（像素）、這一串連射往哪邊偏
           fl: null };                          // 在哪一層：null＝地面，或某棟建築（在它的二樓）
}

function startRaid(mapId) {
  audio(); FLOOR = null;
  M = genMap(mapId);
  setupTownLamps();                                          // 第 219 項：路燈壞了幾盞（修復路燈任務、任務完成後的獎勵）
  setupPolice();                                             // 第 221 項：探索警察局任務期間，槍械室一定有一把好槍
  const L = save.loadout;
  player = newPlayer(L, [L.weapons[0], L.weapons[1]], M.spawn.x, M.spawn.y);
  // 從地下室出口的樓梯走出來：一開始站在樓梯口裡面，轉場打開時走到出生點
  if (M.hatch) {
    const dir = M.hatch.up ? -1 : 1;                         // 出口在上面 → 往下走出來
    player.intro = { y0: M.spawn.y - dir * 16, y1: M.spawn.y, t: 0 };
    player.y = player.intro.y0; player.aim = dir * Math.PI / 2;
  }
  save.loadout = loadoutEmpty();   // 裝備已經「帶出門」了：中途關掉網頁就算死亡
  save.raids++; writeSave();
  R = makeRaidState({ mapId, extT: 0, kills: 0, startTime: performance.now(),   // 共用的欄位（子彈、敵人、粒子、投擲物、香蕉皮、飄字、閃光、經驗……）見 02b_state.js
                      drops: [] });                                            // 丟在地上的道具（漂浮的小圖示）
  for (const [type, n] of Object.entries(MAPS[mapId].enemies)) {
    // 遊蕩的吐彈凝膠：6 成是低階（小吐彈凝膠，出生在屋外）、4 成是高階（任何地方）
    const low = type === 'raider' ? Math.round(n * .6) : 0;
    for (let i = 0; i < n; i++) {
      const lowTier = i < low, et = lowTier ? 'spitlow' : type;
      let p = findOpen(300, M.spawn, lowTier);
      if (et !== 'raider' && et !== 'spitlow') for (let k = 0; k < 20 && inPoliceArea(p.x, p.y); k++) p = findOpen(300, M.spawn, lowTier);   // 第 157 項：警察局裡不出現吐彈凝膠以外的怪物
      R.enemies.push(makeEnemy(et, p.x, p.y));
    }
  }
  for (const g of M.guards || []) R.enemies.push(makeEnemy(g.type, g.x, g.y));   // 超市、辦公室、公園的固定守衛
  setupWarehouseBoss();                                      // 第 222 項：倉庫裡的巨型晶殼獸＝倉庫菁英
  for (const b of M.buildings) if (b.up) for (const g of b.up.guards) { const e = makeEnemy(g.type, g.x, g.y); e.fl = b; R.enemies.push(e); }   // 二樓的守衛
  for (const bs of M.basements || []) for (const g of bs.up.guards) { const e = makeEnemy(g.type, g.x, g.y); e.fl = bs; R.enemies.push(e); }   // 地下室的守衛（第 157 項）
  if (M.camp) {   // 林場營地的守衛
    const c = M.camp;
    for (const type of ['heavy', 'heavy', 'raider', 'raider']) {
      let p; for (let i = 0; i < 50; i++) { p = { x: c.x + rr(16, c.w - 16), y: c.y + rr(16, c.h - 16) }; if (!hitsWall(p.x, p.y, 7)) break; }
      R.enemies.push(makeEnemy(type, p.x, p.y));
    }
  }
  ui.loot = null; ui.bag = false; ui.map = false;
  showScreen('raid');
  toast(`進入「${MAPS[mapId].name}」。找到撤離點並在時間內撤離！`);
}

const curW = () => player.weapons[player.cur];

function updatePlayer(dt) {
  const p = player, busy = anyUI();
  FLOOR = p.fl || null;                                      // 移動、碰撞看玩家所在的樓層
  updateWheel(dt);
  // 出擊時打開任何介面都不能走；藏身處只有中央視窗（任務、天賦、出口）打開時不能走
  const lockMove = state === 'raid' ? busy : (ui.panel === 'crt' || ui.panel === 'exit' || ui.panel === 'bed' || ui.panel === 'lab' || ui.panel === 'npc');
  let mx = 0, my = 0;
  if (!lockMove) { if (keys.KeyW) my--; if (keys.KeyS) my++; if (keys.KeyA) mx--; if (keys.KeyD) mx++; }
  const len = Math.hypot(mx, my); if (len) { mx /= len; my /= len; }
  p.lastDx = len ? mx : (p.lastDx || 0); p.lastDy = len ? my : (p.lastDy || 0);
  // 奔跑：要有耐力、沒有「力竭」才能跑
  const shift = !!(keys.ShiftLeft || keys.ShiftRight);
  // 瞄準：按住右鍵（打開介面、翻滾、按奔跑時不算；藏身處只有在靶場裡可以瞄）
  const w0 = curW();
  p.ads = !!mouse.rdown && !busy && !wheel.open && !shift && p.rollT <= 0 && !!w0 && canShoot();
  if (p.ads) p.adsK = Math.min(1, p.adsK + dt / WEAPONS[w0.id].ads.time);   // 慢慢縮小
  else p.adsK = 0;                                                          // 放開馬上恢復
  updateView(p, dt);                                                        // 瞄準時看得更遠、視角變窄
  // 治療中：按住奔跑、按開槍會中斷治療（醫療品不會被用掉），然後馬上做那個動作
  if (p.healT > 0 && ((shift && len > 0 && !p.exhausted) || (!busy && mouse.fresh && canShoot()))) cancelHeal();
  p.sprint = shift && len > 0 && !p.exhausted && p.healT <= 0;
  if (p.rollT > 0) {                   // 翻滾中：往固定方向快速移動（沒有無敵）
    p.rollT -= dt;
    moveEnt(p, p.rollDx * 154 * dt, p.rollDy * 154 * dt);   // 翻滾距離約 43 像素（0.28 秒 × 154）
  } else {
    let spd = p.healT > 0 ? 35 : p.sprint ? 105 : 70;
    if (p.ads) spd *= .5;              // 瞄準時只能用一半的速度走
    moveEnt(p, mx * spd * dt, my * spd * dt);
  }
  p.moving = len > 0 || p.rollT > 0;
  if (state === 'raid') { stairSwitch(p); FLOOR = p.fl || null; }   // 走到樓梯平台上：自動換樓層
  p.shotT = (p.shotT || 0) + dt;                // 距離上一槍多久了
  if (p.shotT > RECOIL_WAIT) p.recoil = Math.max(0, p.recoil - dt * RECOIL_BACK);   // 後座力：停火一下才慢慢收回來
  if (p.shotT > KICK_WAIT) { const k = Math.exp(-KICK_BACK * dt); p.kx *= k; p.ky *= k; }   // 準心慢慢縮回滑鼠的位置
  // 耐力：奔跑持續消耗；沒在用的時候，休息一下就會回復
  if (p.sprint) { p.stam -= 22 * (1 - TL('stam') * .08) * dt; p.restT = .6; }
  else if (p.rollT <= 0) { p.restT -= dt; if (p.restT <= 0) p.stam = Math.min(p.maxStam, p.stam + p.stamRegen * (p.ads ? .5 : 1) * dt); }   // 瞄準時回復 -50%（第 136 項）
  if (p.stam <= 0) { p.stam = 0; p.exhausted = true; }          // 耐力用完 → 力竭
  if (p.exhausted && p.stam >= p.maxStam * .35) p.exhausted = false;   // 回到 35% 才能再跑
  if (!wheel.open) { const ap = aimPoint(p); p.aim = Math.atan2(ap.y - p.y, ap.x - p.x); }   // 朝準心（含後座力）；選投擲物時角色不跟著滑鼠轉
  p.cd -= dt; p.throwCd -= dt;

  if (p.reloadT > 0) {                 // 換彈中
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      const w = curW(), W = WEAPONS[w.id];
      if (W.single) {                  // 霰彈槍：裝一發，還沒滿而且有子彈就繼續裝下一發
        w.mag += R.free ? 1 : takeFrom(p.bag, W.ammo, 1); beep(700, .03, .06);   // R.free：靶場不扣子彈
        if (w.mag < W.mag && (R.free || countOf(p.bag, W.ammo) > 0)) { p.reloadT = reloadTime(W); p.reloadTotal = p.reloadT; }
      } else {                         // 一般槍：裝到這次的上限（有殘彈就是容量 + 1）
        const need = Math.max(0, (p.reloadCapNow || W.mag) - w.mag);
        w.mag += R.free ? need : takeFrom(p.bag, W.ammo, need); beep(900, .05, .08);
      }
      if (state === 'hideout' && !R.free) { writeSave(); if (ui.view || ui.panel) refreshPanels(); }   // 在地下室換的彈：彈匣、背包都存起來
    }
  }
  if (p.healT > 0) {                   // 治療中：用的是醫療欄裡的東西
    p.healT -= dt;
    // 用的是醫療欄裡的，或是從背包右鍵選「使用」的那一疊（healItem）
    const src = p.healItem || p.med;
    if (p.healT <= 0 && src && src.n > 0) {
      const id = src.id; p.healItem = null;
      p.hp = Math.min(p.maxhp, p.hp + ITEMS[id].heal); src.n--;
      toast(`使用了${ITEMS[id].name}`); beep(660, .1, .08, 'sine');
      if (src === p.med) { if (p.med.n <= 0) refillMed(id); }
      else if (src.n <= 0) { const j = p.bag.indexOf(src); if (j >= 0) removeAt(p.bag, j); }
      if (ui.bag || ui.view) refreshPanels();
    }
  }
  // 射擊
  if (!busy && !wheel.open && mouse.down && p.healT <= 0 && p.rollT <= 0 && canShoot()) {
    const w = curW();
    if (w) {
      const W = WEAPONS[w.id];
      // 霰彈槍裝填到一半，按左鍵可以中斷，直接開槍
      if (W.single && mouse.fresh && p.reloadT > 0 && w.mag > 0) p.reloadT = 0;
      if ((W.auto || mouse.fresh) && p.cd <= 0 && p.reloadT <= 0) {
        if (w.mag > 0) fire(w, W);
        else if (mouse.fresh) { beep(200, .04, .08); startReload(); }
      }
    }
  }
  mouse.fresh = false;
}

// 準心在世界裡的位置＝滑鼠位置＋後座力推開的距離
const aimPoint = p => ({ x: mouse.x + cam.x + p.kx, y: mouse.y + cam.y + p.ky });
// 準心正對著哪個敵人（要活著、看得到）；沒有就回傳 null
function critTarget(p) {
  const ap = aimPoint(p);
  return R.enemies.find(e => e.alive && Math.hypot(e.x - ap.x, e.y - ap.y) < e.r + 2
    && (e.target || enemyVisible(e, p))) || null;           // 看得到的（包含從二樓窗戶看到的）才算
}
// 後座力把準心往外推：方向＝角色 → 準心，再往旁邊偏一點（同一串連射大多往同一邊偏）
function kickCrosshair(p, id) {
  const [push, side] = KICK[id] || [5, 2], m = p.ads ? KICK_ADS : 1;
  const ap = aimPoint(p), dx = ap.x - p.x, dy = ap.y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  if (p.shotT > .3) p.kSide = Math.random() < .5 ? -1 : 1;   // 新的一串：隨機選一邊
  else if (Math.random() < .2) p.kSide *= -1;                 // 偶爾換邊
  const s = side * p.kSide * rr(.4, 1);
  p.kx += (ux * push - uy * s) * m; p.ky += (uy * push + ux * s) * m;
  const k = Math.hypot(p.kx, p.ky); if (k > KICK_MAX) { p.kx *= KICK_MAX / k; p.ky *= KICK_MAX / k; }
}

function fire(w, W) {
  const p = player;
  if (!R.free) w.mag--;                                      // 靶場裡開槍不消耗任何子彈（彈匣也不會減少）
  p.cd = W.rate;
  const spread = currentSpread(p, W);
  const crit = critTarget(p);                        // 開槍「那一刻」準心在誰身上（後座力推開之前）
  kickCrosshair(p, w.id);
  p.recoil = Math.min(W.ads.maxKick, p.recoil + W.ads.kick);   // 開槍後準心彈開一點，連續開槍會越來越大
  p.shotT = 0;
  for (let k = 0; k < W.pellets; k++) {
    const a = p.aim + (Math.random() - .5) * 2 * spread, sp = W.speed * BULLET_SPEED * rr(.92, 1.05);
    // 貼身射擊：從身體到槍口這一段如果有敵人，直接打中（不然貼太近的敵人會在槍口後面）
    const md = muzzleDist(w.id);                     // 槍口離身體多遠（每把槍不一樣長）
    const close = R.enemies.find(e => e.alive && nearFloor(e, p) && [0, .35, .7, 1].some(t => {
      const bx = p.x + Math.cos(a) * md * t, by = p.y + Math.sin(a) * md * t;
      return Math.abs(e.x - bx) < e.r + 1.5 && Math.abs(e.y - by) < e.r + 1.5;
    }));
    if (close) { damageEnemy(close, W.dmg, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, crit }); continue; }
    R.bullets.push({ fl: p.fl, ox: p.x, oy: p.y, x: p.x + Math.cos(p.aim) * md, y: p.y + Math.sin(p.aim) * md, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: W.dmg, owner: 'p', life: W.life / BULLET_SPEED, crit });   // 飛得快，但射程不變
  }
  const mf = muzzleDist(w.id) + 1;                   // 槍口火光：在真正的槍口
  R.particles.push({ x: p.x + Math.cos(p.aim) * mf - 1, y: p.y + Math.sin(p.aim) * mf - 1, vx: 0, vy: 0, life: .05, col: '#fff3a0', s: 3 });
  R.shake = Math.max(R.shake, W.pellets > 1 ? 3 : 1.2);
  sfxShot(.22, w.id === 'shotgun' ? .6 : w.id === 'rifle' ? .8 : 1);
  // 槍聲會吸引附近的敵人
  // 在二樓開槍：地面上的怪物聽到了，會走樓梯追上來
  for (const e of R.enemies) if (e.state === 'patrol' && !e.follow && dist(e, p) < (e.T.hear || 260)) {   // 小吐彈凝膠只聽得到比較近的槍聲
    if (sameFloor(e, p)) { e.state = 'chase'; e.lastX = p.x; e.lastY = p.y; e.lostT = 0; }
    else if (p.fl && !e.fl) e.follow = { b: p.fl, up: true };
  }
}
function startReload() {
  const p = player, w = curW(); if (!w || p.reloadT > 0 || p.healT > 0) return;
  const W = WEAPONS[w.id];
  const cap = reloadCap(w, W);
  if (w.mag >= cap) return;
  if (!R.free && countOf(p.bag, W.ammo) <= 0) { toast(`沒有${ITEMS[W.ammo].name}了！`); return; }
  p.reloadCapNow = cap;                // 換彈開始時就決定這次能裝到幾發
  p.reloadT = p.reloadTotal = reloadTime(W); beep(400, .05, .06);
}
// 殘彈（槍膛裡的一發）：彈匣還有子彈時換彈，膛內那一發會留著 → 換完是「彈匣容量 + 1」
// 彈匣打空才換，膛內沒有子彈 → 只能裝到彈匣容量。霰彈槍是一發一發塞進管子裡，不適用
const reloadCap = (w, W) => W.mag + (w.mag > 0 && !W.single ? 1 : 0);
// 目前的散布（角度）：
//   腰射（沒按右鍵）＝武器本身的散布；瞄準越久縮越小（最小到 W.ads.mul 倍）
//   移動、奔跑會變大（瞄準時移動的懲罰減半）；後座力會讓連續開槍越來越散；天賦再整體縮小
function currentSpread(p, W) {
  const k = p.adsK || 0;
  let s = W.spread * (1 - (1 - W.ads.mul) * k);
  s += (p.moving ? (p.ads ? .015 : .03) : 0) + (p.sprint ? .08 : 0) + (p.recoil || 0);
  return s * (1 - TL('aim') * .08);
}
// 能不能開槍：出擊中可以；藏身處只有在靶場裡可以
const canShoot = () => state === 'raid' || inRange();
const reloadTime = W => W.reload * (1 - TL('reload') * .08);   // 天賦「快速換彈」
// 醫療欄用完了：從背包找「同一種」補上；沒有就空著
function refillMed(id) {
  const p = player, i = p.bag.findIndex(it => it && it.id === id);
  if (i >= 0) { p.med = p.bag[i]; removeAt(p.bag, i); toast(`醫療欄自動補上${ITEMS[id].name} ×${p.med.n}`); }
  else { p.med = null; toast(`${ITEMS[id].name}用完了（Tab 打開背包可以換別的醫療品）`); }
}
// 翻滾：消耗固定耐力，往移動方向（沒在移動就往瞄準方向）滾一小段
function cancelHeal() {                                      // 中斷治療：醫療品還在醫療欄裡
  const p = player; if (!(p.healT > 0)) return;
  p.healT = 0; toast('治療中斷'); beep(260, .05, .05, 'triangle');
}
function startRoll() {
  const p = player, COST = 25;
  if (p.rollT > 0 || p.exhausted || p.stam < COST) return;
  cancelHeal();                                              // 翻滾會中斷治療
  let dx = p.lastDx, dy = p.lastDy;
  if (!(keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD)) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
  p.stam -= COST * (1 - TL('stam') * .08); p.restT = .6;
  p.rollT = .28; p.rollDx = dx; p.rollDy = dy; p.reloadT = 0;
  beep(220, .06, .05, 'triangle');
}
// 投擲：朝滑鼠丟出目前選擇的投擲物，落點就是滑鼠位置（有最遠距離）
function throwItem() {
  const p = player, id = p.throwSel;
  if (!id) { toast('還沒選擇投擲物（Tab 打開背包，點投擲物來選）'); return; }
  if (p.throwCd > 0 || p.rollT > 0 || !canShoot()) return;
  if (!R.free && !takeFrom(p.bag, id, 1)) { toast(`背包裡沒有${ITEMS[id].name}了`); return; }   // 靶場不扣
  const tx = mouse.x + cam.x, ty = mouse.y + cam.y, d = Math.min(150, Math.hypot(tx - p.x, ty - p.y)), a = Math.atan2(ty - p.y, tx - p.x);
  R.throws.push({ id, fl: p.fl || null, sx: p.x, sy: p.y, x: p.x, y: p.y, ex: p.x + Math.cos(a) * d, ey: p.y + Math.sin(a) * d, t: 0, dur: .25 + d / 300, landed: false, fuse: 0 });   // fl：在哪一層丟的
  p.throwCd = .6; beep(300, .05, .05, 'triangle');
}
// ===== 投擲物圓盤：長按 G 打開，用滑鼠選一塊，放開 G 就裝備；短按 G 照舊直接丟 =====
// 身上有幾種投擲物，圓盤就切成幾塊（靶場裡不會消耗，所以全部都能選）
const WHEEL_HOLD = .2, WHEEL_R1 = 66, WHEEL_R0 = 22, WHEEL_DEAD = 14;   // 長按多久才打開、圓盤外圈／內圈半徑、中間不選的範圍
const wheel = { down: false, t: 0, open: false, opts: [], hover: -1 };
const wheelOptions = () => Object.keys(THROWS).filter(id => (R && R.free && inRange()) || countOf(player.bag, id) > 0);
function wheelKeyDown() { if (anyUI()) return; wheel.down = true; wheel.t = 0; }
function wheelCancel() { wheel.down = false; wheel.open = false; }
function updateWheel(dt) {
  if (!wheel.down) return;
  if (anyUI()) { wheelCancel(); return; }
  wheel.t += dt;
  if (!wheel.open && wheel.t >= WHEEL_HOLD) {
    wheel.opts = wheelOptions();
    if (!wheel.opts.length) { toast('身上沒有投擲物'); wheelCancel(); return; }
    wheel.open = true; wheel.hover = -1; beep(520, .04, .05, 'sine');
  }
  if (!wheel.open) return;
  // 滑鼠在圓盤的哪一塊：從正上方開始順時針切成 n 塊；在中間小圓裡＝不換
  const dx = mouse.x - VW / 2, dy = mouse.y - VH / 2, n = wheel.opts.length;
  let h = -1;
  if (Math.hypot(dx, dy) >= WHEEL_DEAD) {
    const seg = Math.PI * 2 / n, a = (Math.atan2(dy, dx) + Math.PI / 2 + seg / 2 + Math.PI * 4) % (Math.PI * 2);
    h = Math.floor(a / seg) % n;
  }
  if (h !== wheel.hover && h >= 0) beep(880, .02, .03, 'sine');
  wheel.hover = h;
}
function wheelKeyUp() {
  if (!wheel.down) return;
  const wasOpen = wheel.open; wheelCancel();
  if (!wasOpen) { if (!anyUI()) throwItem(); return; }   // 短按：直接丟
  if (wheel.hover < 0) return;
  const id = wheel.opts[wheel.hover];
  if (player.throwSel !== id) { player.throwSel = id; toast(`投擲物改成${ITEMS[id].name}`); }
  if (state === 'hideout') { syncLoadout(); writeSave(); }
  beep(660, .05, .06, 'sine');
}
function drawWheel(c) {
  if (!wheel.open) return;
  const cx = VW / 2, cy = VH / 2, n = wheel.opts.length, seg = Math.PI * 2 / n, free = R.free && inRange();
  c.save();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, VW, VH);   // 整個畫面稍微變暗
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const id = wheel.opts[i], mid = -Math.PI / 2 + i * seg, hov = i === wheel.hover, sel = id === player.throwSel;
    c.beginPath();
    if (n === 1) { c.arc(cx, cy, WHEEL_R1, 0, Math.PI * 2); c.moveTo(cx + WHEEL_R0, cy); c.arc(cx, cy, WHEEL_R0, 0, Math.PI * 2, true); }
    else { c.arc(cx, cy, WHEEL_R1, mid - seg / 2, mid + seg / 2); c.arc(cx, cy, WHEEL_R0, mid + seg / 2, mid - seg / 2, true); c.closePath(); }
    c.fillStyle = hov ? 'rgba(255,226,122,.6)' : 'rgba(20,24,28,.6)'; c.fill('evenodd');   // 底色（比原本淡 30%）
    c.strokeStyle = sel ? '#ffe27a' : '#5a646e'; c.lineWidth = sel ? 2 : 1; c.stroke();
    const lx = cx + Math.cos(mid) * 44, ly = cy + Math.sin(mid) * 44;
    c.font = '16px sans-serif'; c.fillStyle = '#fff'; c.fillText(ICON[id], lx, ly - 7);
    c.font = 'bold 12px sans-serif'; c.fillStyle = hov ? '#1a1a1a' : '#fff';
    c.fillText(`${ITEMS[id].name} ${free ? '∞' : '×' + countOf(player.bag, id)}`, lx, ly + 9);
  }
  c.font = 'bold 11px sans-serif'; c.fillStyle = '#aab2ba';
  c.fillText(wheel.hover < 0 ? '不換' : '放開 G', cx, cy);
  // 滑鼠位置：從圓心拉一條線過去
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(mouse.x, mouse.y); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(Math.round(mouse.x) - 1, Math.round(mouse.y) - 1, 3, 3);
  c.restore();
}
// 加經驗值（這場結束時才真的算進存檔）
function addXP(n, x, y) {
  R.xp += n;
  R.floats.push({ x, y: y - 10, text: `+${n} XP`, t: 1, col: '#9be8ff' });
}
function startHeal() {
  const p = player;
  if (p.healT > 0) return;
  if (p.hp >= p.maxhp) { toast('血量是滿的'); return; }
  if (!p.med) { toast('醫療欄是空的（Tab 打開背包，點醫療品來裝備）'); return; }
  const id = p.med.id; p.healItem = null;
  p.reloadT = 0; p.healT = p.healTotal = ITEMS[id].useTime * (1 - TL('heal') * .15); p.healId = id;   // 天賦「急救知識」；healTotal：準心上的紅色圓圈用
}
// 從背包直接使用某一疊醫療品（右鍵選單「使用」）：和按 Q 一樣要花時間，可以被翻滾、奔跑、開槍中斷
function healFrom(it) {
  const p = player;
  if (state !== 'raid') { toast('在藏身處是滿血，用不到'); return; }
  if (p.healT > 0) return;
  if (p.hp >= p.maxhp) { toast('血量是滿的'); return; }
  p.healItem = it; p.reloadT = 0;
  p.healT = p.healTotal = ITEMS[it.id].useTime * (1 - TL('heal') * .15); p.healId = it.id;
}
function switchWeapon(i) {
  if (player.weapons[i] && player.cur !== i) { player.cur = i; player.reloadT = 0; player.cd = .25; beep(500, .03, .05); }
}

// fx, fy：傷害從哪裡來（可以不給）。如果是從背後（看不到的方向）打過來，畫面邊緣那個方向會閃紅色
function damagePlayer(d, fx, fy) {
  if (state !== 'raid' || R.down) return;                   // 已經倒地：不會再受傷
  if (fx != null) R.lastHitA = Math.atan2(player.y - fy, player.x - fx);   // 被打的方向（倒地時往反方向踉蹌）
  player.hp -= d; R.hurt = 1; R.shake = Math.max(R.shake, 3);
  if (fx != null && !inFront(player, fx, fy)) R.backHit = { a: Math.atan2(fy - player.y, fx - player.x), t: 1 };
  for (let i = 0; i < 4; i++) R.particles.push({ x: player.x, y: player.y, vx: rr(-40, 40), vy: rr(-40, 40), life: .3, col: '#a01818', s: 2 });
  if (player.hp <= 0) endRaid(false, '你被擊倒了');
}
// 碎片特效（第 252 項，第 253 項改名、加快，第 254 項等速）：浣熊被打中時拍出來的灰色小塊
//   第 254 項：飛出去速度不變（不會越飛越慢，打擊感比較好），0.25 秒就消失
//   剛飛出來時偏黃、比較亮、有小光暈，慢慢變回灰色、變淡，消失前還保有一半的亮度（畫法在 07_render.js 的 drawFx）
//   (x, y) 從哪裡出來、n 幾塊、a 往哪個方向、spread 左右散開多少（Math.PI＝四面八方）、v0～v1 速度、t0～t1 存在幾秒
//   glow：要不要偏黃發光；drag：越飛越慢的程度（0＝等速）
const DEBRIS_COL = ['#c8c4ba', '#aaa69c', '#8e8a82', '#dcd8ce'], DEBRIS_MARK = '#7c786e';
function debrisPuff(x, y, n, a, spread, v0, v1, t0, t1, glow = true, drag = 0) {
  for (let i = 0; i < n; i++) {
    const d = a + rr(-spread, spread), sp = rr(v0, v1), life = rr(t0, t1);
    R.particles.push({ x: x + rr(-2, 2), y: y + rr(-2, 2), vx: Math.cos(d) * sp, vy: Math.sin(d) * sp - 12, life, life0: life, drag, glow, col: DEBRIS_COL[rnd(DEBRIS_COL.length)], s: 2 + rnd(2) });
  }
}
function damageEnemy(e, d, b) {
  // 爆擊：這顆子彈開槍時，準心就在這個敵人身上 → 傷害 ×1.2，跳出橘色數字
  const crit = b && b.crit === e;
  if (crit) { d *= CRIT_MUL; beep(1400, .04, .05, 'square'); }
  if (crit && !e.target) R.floats.push({ x: e.x + rr(-4, 4), y: e.y - 12, text: `${Math.round(d)}!`, t: .7, col: '#ff8a3a' });
  // 鎮暴警察的盾牌：從正面（前方 120 度）打來的傷害先扣護甲，護甲打光了多的才扣血；從側面、背後打直接扣血
  if (e.armor > 0) {
    const from = b && (b.vx || b.vy) ? Math.atan2(-b.vy, -b.vx) : e.aim;   // 傷害從哪個方向來（子彈飛來的反方向）
    let da = from - e.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) <= SHIELD_HALF) {
      const k = Math.min(e.armor, d); e.armor -= k; d -= k;
      for (let i = 0; i < 3; i++) R.particles.push({ x: e.x + Math.cos(e.aim) * 9, y: e.y + Math.sin(e.aim) * 9, vx: rr(-60, 60), vy: rr(-60, 60), life: .15, col: '#cfe6ff', s: 1 });   // 打在盾上的火花
      beep(1800, .02, .03, 'square');
      if (e.armor <= 0) { R.floats.push({ x: e.x, y: e.y - 18, text: '晶盾碎了！', t: 1.2, col: '#9be8ff' }); beep(300, .15, .08, 'sawtooth'); }
      if (e.state === 'patrol') { e.state = 'chase'; e.lastX = player.x; e.lastY = player.y; e.lostT = 0; }
      if (d <= 0) return;
    }
  }
  if (e.target) {                      // 靶場的靶：不會壞，只顯示傷害數字並記錄 DPS
    e.flash = .08; d = Math.round(d);
    R.floats.push({ x: e.x + rr(-4, 4), y: e.y - 12, text: crit ? `${d}!` : String(d), t: .8, col: crit ? '#ff8a3a' : '#ffe27a' });
    R.dmgLog.push({ t: performance.now() / 1000, d });
    for (let i = 0; i < 2; i++) R.particles.push({ x: e.x, y: e.y, vx: rr(-30, 30), vy: rr(-30, 30), life: .2, col: '#c9a070', s: 1 });
    return;
  }
  e.hp -= d; e.flash = .08;
  if (e.state === 'patrol') { e.state = 'chase'; e.lastX = player.x; e.lastY = player.y; e.lostT = 0; }
  // 第 252 項：打中浣熊 → 身上拍出一團碎片特效，順著子彈的方向往浣熊背後飛散；地上留下淡淡的痕跡（也在背後）
  const ha = Math.atan2(b.vy || 0, b.vx || 1);
  debrisPuff(e.x, e.y - 4, 6, ha, .6, 60, 144, .25, .25);   // 等速飛 0.25 秒，飛的距離和第 253 項差不多
  if (Math.random() < .6) { const k = rr(4, 10); R.decals.push({ x: e.x + Math.cos(ha) * k + rr(-2, 2), y: e.y + 2 + Math.sin(ha) * k * .6 + rr(-2, 2), c: DEBRIS_MARK }); if (R.decals.length > 500) R.decals.shift(); }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.alive = false; R.kills++; save.kills++;
  beep(150, .15, .1, 'sawtooth');
  const RW = ENEMY_REWARDS[e.type] || {};                    // 第 3 步：經驗值、掉落、金幣改成讀 02_data.js 的 ENEMY_REWARDS
  addXP(RW.xp, e.x, e.y);
  questOnKill(e);                                            // 擊殺型任務的進度（03b_quests.js）
  // 第 251 項：浣熊倒下的地方留下一個翻倒的垃圾桶，可以搜：牠身上的東西（不會掉槍；第 248 項起不掉晶核碎片）；什麼都沒掉就不留
  const items = [];
  for (const d of RW.drops || []) {                         // 依序判斷每一筆掉落
    if (d.p !== undefined && !(Math.random() < d.p)) continue;
    for (let k = d.times ? ri(d.times[0], d.times[1]) : 1; k > 0; k--) {
      const id = d.pick ? pickWeighted(d.pick)[0] : d.id;
      addItem(items, makeItem(id, d.n ? ri(d.n[0], d.n[1]) : 1));
    }
  }
  // 怪物吞下去的金幣：大隻的比較多
  const coins = RW.coin;
  if (coins && Math.random() < coins[0]) addItem(items, makeItem('coin', ri(coins[1], coins[2])));
  debrisPuff(e.x, e.y - 3, 12, 0, Math.PI, 25, 85, .5, .9, false, 5);   // 倒下時揚起一大團灰塵（往四面八方）；第 254 項：恢復第 252 項的灰塵（不發光、不偏黃、越飛越慢）
  if (items.length) (e.fl ? e.fl.up.containers : M.containers).push({ kind: 'body', name: '浣熊垃圾桶', x: e.x, y: e.y + 2, items, found: 0, revealT: 0, opened: false, col: e.T.body, big: e.type === 'heavy', dir: Math.random() < .5 ? 1 : -1 });
}

function pickPatrol(e) {
  const guard = e.type === 'riot', bx = guard ? e.home.x : e.x, by = guard ? e.home.y : e.y;   // 鎮暴警察只在守的箱子附近走動
  for (let i = 0; i < 12; i++) {
    const a = rr(0, 6.28), d = guard ? rr(10, 50) : rr(30, 120), x = bx + Math.cos(a) * d, y = by + Math.sin(a) * d;
    if (!hitsWall(x, y, e.r + 1) && los(e.x, e.y, x, y)) { e.tx = x; e.ty = y; return; }
  }
  e.tx = e.x; e.ty = e.y;
}
function stepToward(e, tx, ty, spd, dt) {   // 朝目標走一步，走到了回傳 true
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  if (d < 4) return true;
  const k = Math.min(d, spd * dt) / d, ox = e.x, oy = e.y;
  moveEnt(e, dx * k, dy * k);
  if (Math.hypot(e.x - ox, e.y - oy) < spd * dt * .3) e.stuck += dt; else e.stuck = Math.max(0, e.stuck - dt);
  return false;
}

// 敵人 AI：巡邏 → 看到/聽到你 → 追擊（射擊或撲咬） → 跟丟了一段時間 → 回去巡邏
function updateEnemy(e, dt) {
  const p = player, T = e.T;
  FLOOR = e.fl || null;                              // 移動、視線看這隻怪物所在的樓層
  e.cd -= dt; e.flash -= dt;
  if (e.stun > 0) { e.stun -= dt; e.atkPh = null; return; }   // 踩到香蕉皮滑倒：什麼都不能做（撲到一半也會被打斷）
  if (e.blind > 0) e.blind -= dt;                    // 被閃光彈閃到：看不到玩家
  // 走樓梯追玩家：沿著 U 字樓梯一步一步走（走到平台時自動換樓層），走完了繼續追
  if (e.follow) {
    const f = e.follow, pts = f.pts || (f.pts = stairPath(f.b, f.up)), tgt = pts[f.i || 0];
    if (stepToward(e, tgt.x, tgt.y, T.speed, dt) || dist(e, tgt) < 6) { f.i = (f.i || 0) + 1; e.stuck = 0; }
    stairSwitch(e);
    if (f.i >= pts.length) { e.follow = null; e.state = 'chase'; e.lastX = p.x; e.lastY = p.y; e.lostT = 0; e.stuck = 0; }
    else if (e.stuck > 2.5) { e.follow = null; e.state = 'patrol'; e.stuck = 0; pickPatrol(e); }   // 走不到樓梯就放棄
    e.aim = Math.atan2(tgt.y - e.y, tgt.x - e.x);
    return;
  }
  const d = dist(e, p);
  const see = nearFloor(e, p) && !(e.blind > 0) && d < T.view && los(e.x, e.y, p.x, p.y);   // 不同樓層看不到（都在樓梯間裡例外）
  if (see) {
    if (e.state !== 'chase') { e.state = 'chase'; e.seeT = 0; }
    e.lastX = p.x; e.lastY = p.y; e.seeT += dt; e.lostT = 0;
    if (!(T.blast && e.windT > 0)) e.aim = Math.atan2(p.y - e.y, p.x - e.x);   // 鎮暴浣熊瞄準時轉得比較慢（在 updateRiot 裡轉）
  } else e.seeT = 0;

  if (e.state === 'patrol') {
    if (e.idleT > 0) { e.idleT -= dt; return; }
    if (stepToward(e, e.tx, e.ty, T.speed * .45, dt) || e.stuck > 1) { e.stuck = 0; e.idleT = rr(.5, 2.5); pickPatrol(e); }
    e.aim = Math.atan2(e.ty - e.y, e.tx - e.x);
    return;
  }
  if (T.melee) {                       // 近戰型（軍刀浣熊）：直接衝過來砍
    // 音效：剛開始追的時候拔刀「鏘」一聲；追到 150 像素內，聽得到牠跑過來的腳步聲（越近越急促）
    if (!e.barked) { e.barked = true; sfxDrawSaber(e); e.growlT = .5; }
    e.growlT -= dt;
    if (d < 150 && e.growlT <= 0) { sfxSteps(e); e.growlT = .3 + .5 * d / 150; }
    if (e.atkPh) { updateLunge(e, dt); return; }         // 攻擊中（前搖 → 撲 → 硬直）：不追、不轉向
    stepToward(e, see ? p.x : e.lastX, see ? p.y : e.lastY, T.speed, dt);
    // 靠近到 20 像素內 → 開始前搖；撲的方向現在就決定好（前搖中不會跟著主角轉）
    if (see && d < 20 && e.cd <= 0 && nearFloor(e, p)) {
      e.atkPh = 'wind'; e.atkT = SABER_WIND; e.atkDir = Math.atan2(p.y - e.y, p.x - e.x); e.aim = e.atkDir;
      if (AC) beep(900, .12, .04 * clamp(1 - d / 200, .2, 1), 'sawtooth');   // 「嘶」
    }
    if (!see) { e.lostT += dt; if (e.lostT > 4 || e.stuck > 1.2) { e.state = 'patrol'; e.stuck = 0; e.barked = false; pickPatrol(e); } }   // 放棄追了，下次發現會再吠
    return;
  }
  if (T.blast) { updateRiot(e, dt, see, d); return; }   // 鎮暴浣熊：靠近開霰彈槍
  if (see) {                           // 射擊型：保持距離、左右移動、開火
    const a = e.aim; let vx, vy;
    if (d > T.keep) { vx = Math.cos(a); vy = Math.sin(a); }
    else if (d < T.keep * .6) { vx = -Math.cos(a); vy = -Math.sin(a); }
    else { vx = -Math.sin(a) * e.strafe; vy = Math.cos(a) * e.strafe; }
    if (Math.random() < dt * .6) e.strafe = -e.strafe;
    if (T.atk && d > T.atk) { vx = Math.cos(a) * .6; vy = Math.sin(a) * .6; e.windT = 0; }   // 低階：還太遠 → 慢慢靠近，不攻擊
    if (e.windT > 0) { vx *= .3; vy *= .3; }                  // 前搖中幾乎站著不動
    moveEnt(e, vx * T.speed * dt, vy * T.speed * dt);
    if (T.wind) {                                            // 低階：每次吐之前先鼓起來（前搖），給玩家反應時間
      if (!(e.windT > 0) && e.cd <= 0 && e.seeT > T.react && d <= T.atk) e.windT = T.wind;
      else if (e.windT > 0) { e.windT -= dt; if (e.windT <= 0) enemyShoot(e); }
    } else if (e.seeT > T.react && e.cd <= 0) enemyShoot(e);
  } else {
    e.lostT += dt; e.windT = 0;
    if (!stepToward(e, e.lastX, e.lastY, T.speed, dt)) e.aim = Math.atan2(e.lastY - e.y, e.lastX - e.x);
    if (e.lostT > (T.giveUp || 5) || e.stuck > 1.2) { e.state = 'patrol'; e.stuck = 0; pickPatrol(e); }
  }
}
// 軍刀浣熊的揮砍（第 250 項）：前搖（舉刀）→ 往前衝（衝 14 像素、刀往下劈）
//   第 257 項：前搖 0.4→0.2 秒、揮刀 0.12→0.06 秒（都快一倍；衝的距離不變）
const SABER_WIND = .2, SABER_SWING = .06;
//  → 劈到的瞬間主角還在前方 18 像素內才受傷 → 硬直 0.5 秒
function updateLunge(e, dt) {
  const p = player;
  e.atkT -= dt;
  if (e.atkPh === 'wind') {
    if (e.atkT <= 0) { e.atkPh = 'lunge'; e.atkT = SABER_SWING; e.lungeHit = false; sfxSwish(e); }   // 揮刀的「咻」
  } else if (e.atkPh === 'lunge') {
    const s = 14 / SABER_SWING * dt; moveEnt(e, Math.cos(e.atkDir) * s, Math.sin(e.atkDir) * s);
    if (e.atkT <= 0) {
      // 劈下去的那一刻：主角在牠前方（左右 60 度內）、18 像素內、同一層 → 砍到
      const d = dist(e, p);
      let da = Math.atan2(p.y - e.y, p.x - e.x) - e.atkDir; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d < e.r + p.r + 7 && Math.abs(da) < Math.PI / 3 && nearFloor(e, p) && !p.intro) {
        damagePlayer(e.T.melee, e.x, e.y); beep(110, .08, .12, 'sawtooth');
      } else beep(260, .05, .03, 'square');                 // 打空：輕輕的「啪」
      e.atkPh = 'rec'; e.atkT = .5;
    }
  } else if (e.atkPh === 'rec') {
    if (e.atkT <= 0) { e.atkPh = null; e.cd = 0; }           // 硬直結束，可以再攻擊
  }
}
// 鎮暴浣熊（第 250 項：腐蝕黏液改成霰彈槍）：看到玩家就慢慢靠近；進到射程後停下來舉槍瞄準 wind 秒（第 256 項起不再閃白）
// → 開一槍霰彈 → 等 rest 秒。瞄準時轉向比較慢（每秒最多轉 2 弧度），玩家可以往旁邊翻滾躲開
function updateRiot(e, dt, see, d) {
  const p = player, B = e.T.blast;
  if (e.windT > 0) {                                         // 舉槍瞄準中：站著不動
    const want = Math.atan2(p.y - e.y, p.x - e.x);
    let da = want - e.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
    e.aim += clamp(da, -2 * dt, 2 * dt);                     // 慢慢轉向玩家
    e.windT -= dt;
    if (e.windT <= 0) { e.windT = 0; shotgunBlast(e, B.pellets, B.spread * 2 / (B.pellets - 1), B.dmg, B.range * 1.3 / 230); e.cd = B.rest; }
    return;
  }
  if (see) {
    if (d > B.range * .7) stepToward(e, p.x, p.y, e.T.speed, dt);   // 靠近到射程內
    if (d < B.range + 8 && e.seeT > e.T.react && e.cd <= 0) e.windT = B.wind;   // 停下來瞄準
  } else {
    e.lostT += dt;
    if (!stepToward(e, e.lastX, e.lastY, e.T.speed, dt)) e.aim = Math.atan2(e.lastY - e.y, e.lastX - e.x);
    if (e.lostT > 5 || e.stuck > 1.2) { e.state = 'patrol'; e.stuck = 0; pickPatrol(e); }
  }
}
// 敵人開槍（第 250 項：浣熊拿真正的槍，子彈從槍口出來、槍口冒火光）
// 回傳槍口離身體中心多遠
function enemyMuzzle(e, a) {
  const G = RACC[e.type], md = muzzleDist(G.weapon) * (G.scale || 1);
  R.particles.push({ x: e.x + Math.cos(a) * (md + 1) - 1, y: e.y + Math.sin(a) * (md + 1) - 1, vx: 0, vy: 0, life: .05, col: '#fff3a0', s: 3 });
  return md;
}
// 霰彈：一次扇形射出 n 顆（每顆間隔 step 弧度，再加一點亂數）；life：飛幾秒（決定射程）
function shotgunBlast(e, n, step, dmg, life) {
  const md = enemyMuzzle(e, e.aim);
  for (let k = 0; k < n; k++) {
    const a = e.aim + (k - (n - 1) / 2) * step + rr(-.04, .04);
    R.bullets.push({ fl: e.fl, ox: e.x, oy: e.y, x: e.x + Math.cos(a) * md, y: e.y + Math.sin(a) * md, vx: Math.cos(a) * 230 * BULLET_SPEED, vy: Math.sin(a) * 230 * BULLET_SPEED, dmg, owner: 'e', life: life / BULLET_SPEED });
  }
  sfxShot(clamp(1 - dist(e, player) / 400, .03, 1) * .22, .6);   // 霰彈槍低沉的「碰」
}
//   手槍浣熊、小混混浣熊：手槍子彈，手槍浣熊一次連開 2 發；小混混的子彈比較慢（看得到、閃得掉）
//   重裝浣熊：霰彈槍，一次扇形射出 3～5 顆
function enemyShoot(e) {
  const W = WEAPONS[e.T.weapon], vol = clamp(1 - dist(e, player) / 400, .03, 1) * .16;
  if (e.type === 'heavy') { shotgunBlast(e, ri(3, 5), .16, 7, 1.2); e.cd = rr(1.3, 2.0); return; }
  const a = e.aim + (Math.random() - .5) * 2 * e.T.acc * 1.2;   // 敵人散布 +20%
  const spd = e.T.spit || 150, md = enemyMuzzle(e, a);           // 子彈速度（見 02_data.js 的 spit；射程不變）
  // wide：碰到玩家的判定比一般子彈寬一點（沿用原本黏液彈的大小，難度不變）
  R.bullets.push({ fl: e.fl, ox: e.x, oy: e.y, x: e.x + Math.cos(a) * md, y: e.y + Math.sin(a) * md, vx: Math.cos(a) * spd * BULLET_SPEED, vy: Math.sin(a) * spd * BULLET_SPEED, dmg: W.dmg * e.T.dmgMul, owner: 'e', life: 1.6 * 150 / spd / BULLET_SPEED, wide: true });
  e.burst++;
  if (e.burst >= e.T.burst) { e.burst = 0; e.cd = e.T.gap ? rr(e.T.gap[0], e.T.gap[1]) : rr(.9, 1.7); } else e.cd = W.rate * 1.6;
  sfxShot(vol * .8, e.type === 'spitlow' ? .9 : 1.1);           // 手槍聲（小混混的舊手槍聲音比較悶）
}

// 子彈會不會被擋住：會擋路的東西大多也擋子彈；拒馬（鐵絲網架子）和「矮家具」子彈穿得過去
// 矮家具：收銀台 2、辦公桌 3、床 4、流理台 5、噴水池 6、長椅 7、拒馬 12、會議長桌 14、沙發 15、小桌子 16、浴缸 17
// （貨架、書櫃、加油機、溜滑梯、建材堆、水泥護欄比較高，還是會擋）
const LOW_FURN = new Set([FURN.REGISTER, FURN.DESK, FURN.BED, FURN.SINK, FURN.FOUNTAIN_OLD, FURN.BENCH, FURN.BARRICADE, FURN.LONG_TABLE, FURN.SOFA, FURN.ROUND_TABLE, FURN.BATHTUB, FURN.PLANTER, FURN.FOUNTAIN, FURN.POND, FURN.FENCE, FURN.PALLET, FURN.WORKBENCH, FURN.RUBBLE, FURN.POLICE_FENCE, FURN.SCARECROW, FURN.TENT, FURN.CAMPFIRE, FURN.GARDEN_FENCE]);   // 53：菜園的矮木籬笆（第 169 項）   // 46 碎磚堆、47 警察局鐵欄杆、48 稻草人、49 帳篷、50 營火   // 19：花圃、21：圓形噴水池、22：池塘；40 鐵網（子彈穿過網眼）、43 棧板、44 工作台（第 158 項）
function blocksShot(x, y) {
  const v = tileAt(x, y);
  if (!solidMove(v) || v === T_WIN || v === T_AIR) return false;   // 窗戶、外面的半空中：子彈穿得過去
  if (v === T_FURN) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    const k = FLOOR ? FLOOR.up.furn[(ty - FLOOR.y) * FLOOR.w + tx - FLOOR.x] : M.furn && M.furn[ty * M.w + tx];   // 二樓看那一層的家具
    if (LOW_FURN.has(k)) return false;
  }
  return true;
}
function updateBullets(dt) {
  const steps = 3;
  for (const b of R.bullets) {
    FLOOR = b.fl || null;                                    // 子彈在哪一層飛（二樓射出去的：穿過窗戶後在半空中飛，不會撞到地面的牆）
    // 第 122 項：子彈是在槍口／嘴巴前面才出現的 → 第一次移動前，先檢查「身體中心 → 出現的位置」這一段有沒有牆
    // （不然站在牆邊時，子彈會直接出現在牆的另一邊）
    if (!b.spawnChecked) {
      b.spawnChecked = true;
      if (b.ox != null) {
        const n = Math.ceil(Math.hypot(b.x - b.ox, b.y - b.oy) / 2);
        for (let k = 1; k <= n; k++) if (blocksShot(b.ox + (b.x - b.ox) * k / n, b.oy + (b.y - b.oy) * k / n)) { b.dead = true; break; }
        if (b.dead) continue;
      }
    }
    for (let s = 0; s < steps && !b.dead; s++) {
      b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
      if (blocksShot(b.x, b.y)) {          // 打到牆：冒火花（樓梯的扶手是細欄杆，子彈穿得過去）
        b.dead = true;
        for (let i = 0; i < 3; i++) R.particles.push({ x: b.x - b.vx * .01, y: b.y - b.vy * .01, vx: rr(-50, 50), vy: rr(-50, 50), life: .15, col: '#ffd36b', s: 1 });
        break;
      }
      if (b.owner === 'p') {
        for (const e of R.enemies) {
          if (!e.alive || Math.abs(e.x - b.x) >= e.r + 1.5 || Math.abs(e.y - b.y) >= e.r + 1.5) continue;
          if (!nearFloor(e, b)) {
            // 從二樓窗戶往外打地面上的怪物：有機率失誤（子彈穿過去、沒有傷害，頭上跳 MISS）
            // 失誤機率：60 像素內 30%，之後每遠 40 像素 +10%，最高 75%
            if (!(b.fl && !e.fl && !inFootprint(b.fl, e.x, e.y))) continue;   // 其他不同樓層的情況：打不到
            if (b.rolled && b.rolled.has(e)) continue;                        // 已經判定過 MISS 的，不再判定
            const dd = Math.hypot(e.x - b.ox, e.y - b.oy), miss = Math.min(.75, .3 + Math.max(0, dd - 60) / 40 * .1);
            if (Math.random() < miss) {
              (b.rolled = b.rolled || new Set()).add(e);
              R.floats.push({ x: e.x, y: monTop(e) - 6, text: 'MISS', t: .7, col: '#c8d0d8' });
              continue;
            }
          }
          damageEnemy(e, b.dmg, b); b.dead = true; break;
        }
      } else if (nearFloor(b, player) && Math.abs(player.x - b.x) < player.r + (b.wide ? 2 : 1) && Math.abs(player.y - b.y) < player.r + (b.wide ? 2 : 1)) { damagePlayer(b.dmg, b.x - b.vx, b.y - b.vy); b.dead = true; }   // 只打得到同一層的玩家
    }
    b.life -= dt; if (b.life <= 0) b.dead = true;
  }
  R.bullets = R.bullets.filter(b => !b.dead);
}

// ---- 丟在地上的道具 ----
const PIX_IMG = {};                                          // 像素圖示的圖片（畫在遊戲畫面上用）
for (const id in PIX) { const im = new Image(); im.src = PIX[id]; PIX_IMG[id] = im; }
const RARITY_COL = ['#b0b0b0', '#4a8fe0', '#a45ee0', '#e0b040'];
const nearestDrop = () => {                                  // 角色旁邊（20 像素內）最近的地上道具
  let best = null, bd = 20;
  for (const d of R.drops || []) { if (!sameFloor(d, player)) continue; const dd = Math.hypot(d.x - player.x, d.y - player.y); if (dd < bd) { bd = dd; best = d; } }
  return best;
};
function pickUpDrop(d) {                                     // 撿起來：直接放進背包（不用打開視窗）
  const copy = { ...d.it };
  addItem(player.bag, copy, bagCap());
  if (copy.n === d.it.n) { toast('背包滿了！'); return; }
  if (copy.n > 0) d.it.n = copy.n; else R.drops.splice(R.drops.indexOf(d), 1);
  toast(`撿起了${ITEMS[d.it.id].name}`); beep(800, .04, .05, 'sine');
  if (ITEMS[d.it.id].type === 'throw' && !player.throwSel) player.throwSel = d.it.id;
}
// 畫地上的道具：自己的小圖示（約 10 像素）上下漂浮，底下有影子，外圍一圈品質顏色的光
function drawDrops(fl = null) { for (const d of R.drops || []) if ((d.fl || null) === fl) drawDrop(d); }   // 只畫某一層的
function drawDrop(d) {
  const t = performance.now() / 1000, near = anyUI() ? null : nearestDrop();
  {
    const bob = Math.round(Math.sin(t * 3 + d.ph) * 2), x = Math.round(d.x), y = Math.round(d.y) - 6 + bob;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 4 + (bob > 0 ? 1 : 0), Math.round(d.y) + 2, 8 - (bob > 0 ? 2 : 0), 2);   // 影子（飄高時變小）
    const g = ctx.createRadialGradient(x, y, 1, x, y, 9);
    g.addColorStop(0, RARITY_COL[rarity(d.it)] + '88'); g.addColorStop(1, RARITY_COL[rarity(d.it)] + '00');
    ctx.fillStyle = g; ctx.fillRect(x - 9, y - 9, 18, 18);
    if (PIX_IMG[d.it.id]) ctx.drawImage(PIX_IMG[d.it.id], x - 6, y - 5, 12, 10);
    else { ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ICON[d.it.id], x, y + 1); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'; }
    if (d === near && (t * 4 | 0) % 2) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1; ctx.strokeRect(x - 7.5, y - 7.5, 15, 15); }   // 可以撿的那一件閃黃框
  }
}
// 玩家所在樓層的容器：地面＝地圖上的；二樓＝那棟建築二樓的
const floorContainers = () => player && player.fl ? player.fl.up.containers : M.containers;
// 牢門的鎖：按住 E 撬開（約 3 秒，會發出聲音，附近的怪物會過來）（第 5 步：從 05_maprender.js 搬過來，這是遊戲邏輯不是畫圖）
const PRY_TIME = 3;
function nearLockedDoor() {
  const p = player, b = p.fl; if (!b || !b.basement) return null;
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = tx + dx, y = ty + dy; if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) continue;
    const i = (y - b.y) * b.w + x - b.x;
    if (b.up.furn[i] === FURN.CELL_DOOR_LOCKED && Math.hypot(x * TILE + 8 - p.x, y * TILE + 8 - p.y) < 22) return { b, x, y, i };
  }
  return null;
}
function updatePry(dt) {
  if (!R.pry) return;
  const d = nearLockedDoor();
  if (!keys.KeyE || !d || d.i !== R.pry.i) { R.pry = null; return; }      // 放開 E 或走開：中斷
  R.pry.t += dt;
  if ((R.pry.t * 6 | 0) !== (R.pry.k || 0)) { R.pry.k = R.pry.t * 6 | 0; beep(180 + rnd(60), .03, .03, 'square'); }   // 撬鎖的金屬聲
  if (R.pry.t >= PRY_TIME) {
    d.b.up.t[d.i] = T_FLOOR; d.b.up.furn[d.i] = FURN.CELL_DOOR_OPEN; d.b.up.cv = null;     // 牢門打開了（重畫地下室）
    toast('🔓 牢門撬開了'); beep(420, .08, .06, 'triangle'); R.pry = null;
  }
}
function startPry() {
  const d = nearLockedDoor(); if (!d) return false;
  R.pry = { i: d.i, t: 0 };
  for (const e of R.enemies) if (e.fl === d.b && e.state === 'patrol' && dist(e, player) < 220) { e.state = 'chase'; e.lastX = player.x; e.lastY = player.y; e.lostT = 0; }   // 撬鎖的聲音：附近的怪物過來
  return true;
}
// ===== 第 219 項：修復路燈 =====
// 地圖產生好之後，重新決定每盞路燈的狀態：
//   完全不亮（off）：平常 40%；「修復路燈」完成後只剩 15%（少掉的都變成正常亮）。故障冒電光（faulty）一直是 25%
//   「修復路燈」進行中：故障路燈至少 LAMP_MIN 盞，不夠的話從其他路燈補，每次挑「離已經故障的最遠」的那盞（平均分散在地圖各處）
const LAMP_MIN = 10, REPAIR_TIME = 2;
function setupTownLamps() {
  const L = M.lamps || []; if (!L.length) return;
  const offP = questDone('fix_lamps') ? .15 : .40;
  for (const l of L) { const r = Math.random(); l.mode = r < offP ? 'off' : r < offP + .25 ? 'faulty' : 'on'; }
  if (!lampQuestOn()) return;
  const F = L.filter(l => l.mode === 'faulty' && !lampBroken(l)), cand = L.filter(l => l.mode !== 'faulty' && !lampBroken(l));
  while (F.length < LAMP_MIN && cand.length) {
    let best = 0, bd = -1;
    cand.forEach((l, i) => { const d = F.length ? Math.min(...F.map(f => Math.hypot(f.x - l.x, f.y - l.y))) : Math.random(); if (d > bd) { bd = d; best = i; } });
    const l = cand.splice(best, 1)[0]; l.mode = 'faulty'; F.push(l);
  }
}
// 站在哪一盞故障路燈旁邊（只有任務進行中、在地面上才算）
function nearFaultyLamp() {
  if (!lampQuestOn() || player.fl) return null;
  let best = null, bd = 22;
  for (const l of M.lamps || []) { if (l.mode !== 'faulty' || lampBroken(l)) continue; const d = Math.hypot(l.x - player.x, l.y - player.y); if (d < bd) { bd = d; best = l; } }
  return best;
}
const hasWrench = () => countOf(player.bag, 'wrench') > 0;
function startRepair() {
  const l = nearFaultyLamp(); if (!l) return false;
  if (!hasWrench()) { toast('🔧 需要扳手才能修理（背包裡要有一把）'); beep(220, .08, .05, 'square'); return true; }
  R.repair = { l, t: 0, hp: player.hp };
  return true;
}
function updateRepair(dt) {
  if (!R.repair) return;
  const rp = R.repair;
  if (!keys.KeyE || nearFaultyLamp() !== rp.l || !hasWrench()) { R.repair = null; return; }        // 放開 E 或走開：中斷
  if (player.hp < rp.hp) { R.repair = null; toast('被攻擊了，修理中斷！'); return; }              // 被打：中斷
  rp.t += dt;
  if ((rp.t * 3 | 0) !== (rp.k || 0)) { rp.k = rp.t * 3 | 0; beep(520 + rnd(80), .04, .04, 'square'); }   // 扳手敲打的聲音
  if (rp.t >= REPAIR_TIME) {
    rp.l.mode = 'on'; rp.l.zap = 0; R.repair = null;
    const tk = curTask(); save.task.prog = Math.min(tk.n, save.task.prog + 1);
    toast(save.task.prog >= tk.n ? `💡 路燈修好了！${tk.n}/${tk.n}　活著撤離就完成任務` : `💡 路燈修好了 ${save.task.prog}/${tk.n}`);
    beep(880, .12, .06, 'sine');
  }
}
// ===== 第 221 項：探索警察局 =====
// 任務進行中、地方還沒全部去過：每一幀看角色站在哪裡，走進槍械室／證物室（一樓）、拘留室（地下室）就打勾
const policeQuestOn = () => { const tk = curTask(); return !!tk && tk.type === 'visitExtract' && !visitedAll(tk); };
const inRect = (tx, ty, [x0, y0, x1, y1]) => tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1;
function updateVisit() {
  if (!policeQuestOn() || !player) return;
  const tk = curTask(), tx = Math.floor(player.x / TILE), ty = Math.floor(player.y / TILE), fl = player.fl;
  tk.places.forEach(([id, name], k) => {
    if (visited(k)) return;
    let inside = false;
    if (id === 'cells') inside = !!(fl && fl.basement && fl.cells && inRect(tx, ty, fl.cells));
    else if (!fl) inside = (M.buildings || []).some(b => b.rooms && b.rooms[id] && inRect(tx, ty, b.rooms[id]));
    if (!inside) return;
    save.task.prog |= 1 << k;
    const n = tk.places.filter((_, j) => visited(j)).length;
    toast(n >= tk.places.length ? `🔍 已探索：${name}　三個地方都看過了，活著撤離就完成任務` : `🔍 已探索：${name}（${n}/${tk.places.length}）`);
    beep(760, .1, .05, 'sine');
  });
}
// 任務進行中：警察局槍械室的槍械櫃，至少一個裡面有一把好槍（霰彈槍或突擊步槍）
function setupPolice() {
  const tk = curTask(); if (!tk || tk.type !== 'visitExtract') return;
  for (const b of M.buildings || []) {
    if (!b.rooms || !b.rooms.armory) continue;
    const lockers = M.containers.filter(c => c.kind === 'gunlocker' && inRect(c.tx, c.ty, b.rooms.armory));
    if (!lockers.length || lockers.some(c => c.items.some(it => it.id === 'shotgun' || it.id === 'rifle'))) continue;
    const g = Math.random() < .5 ? 'shotgun' : 'rifle', it = makeItem(g); it.mag = WEAPONS[g].mag;
    addItem(lockers[0].items, it);
  }
}
// ===== 第 222 項：清除倉庫菁英 =====
// 守在廢棄大倉庫裡面的巨型晶殼獸標成 where: 'warehouse'（被引到倉庫外面才打倒也算）。
// 「清除倉庫菁英」進行中、倉庫裡剛好沒有（守衛沒放成功）時，在倉庫中間補一隻
function setupWarehouseBoss() {
  const W = (M.buildings || []).filter(b => b.type === 'warehouse'); if (!W.length) return;
  const inWh = e => W.find(b => inRect(Math.floor(e.x / TILE), Math.floor(e.y / TILE), [b.x, b.y, b.x + b.w - 1, b.y + b.h - 1]));
  for (const e of R.enemies) if (e.type === 'heavy' && !e.fl && inWh(e)) e.where = 'warehouse';
  const tk = curTask();
  if (!tk || tk.where !== 'warehouse' || R.enemies.some(e => e.where === 'warehouse')) return;
  const b = W[0];
  for (let k = 0; k < 200; k++) {
    const x = b.x + 1 + rnd(b.w - 2), y = b.y + 1 + rnd(b.h - 2);
    if (M.t[y * M.w + x] !== T_FLOOR) continue;
    const e = makeEnemy('heavy', x * TILE + 8, y * TILE + 8); e.where = 'warehouse'; R.enemies.push(e); return;
  }
}
// ---- U 字樓梯：走到平台上自動換樓層（左邊兩格＝一樓、右邊兩格＝二樓） ----
// 在哪一棟的樓梯間裡（含平台、兩段樓梯；不含前面的走道）
// 所有的樓梯間：有二樓的建築＋地下室（第 157 項）；每一個都有 .up.well（樓梯間位置）
const allWells = () => [...(M.buildings || []).filter(b => b.up && b.up.well), ...(M.basements || [])];
// fl（第 172 項）：只找「連到這一層」的樓梯間——每座樓梯只連接一樓（null）和它自己通往的那一層；不給 fl 就不管樓層
function wellOf(x, y, fl) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  for (const b of allWells()) {
    if (fl !== undefined && fl !== null && fl !== b) continue;
    const w = b.up.well; if (tx >= w.c0 && tx <= w.c0 + 4 && ty >= w.r0 && ty <= w.r0 + 3) return b;
  }
  return null;
}
// 同一層，或兩個都在同一個樓梯間裡（在樓梯上看得到、打得到上下層的對方）
const nearFloor = (a, b) => { if (sameFloor(a, b)) return true; const w = wellOf(a.x, a.y, a.fl || null); return !!w && w === wellOf(b.x, b.y, b.fl || null); };
function stairSwitch(ent) {
  const tx = Math.floor(ent.x / TILE), ty = Math.floor(ent.y / TILE);
  for (const b of allWells()) {
    if (ent.fl && ent.fl !== b) continue;                     // 第 172 項：在別的樓層（例如二樓）踩到往地下室樓梯的正上方：不算
    const w = b.up.well;
    if (ty !== w.r0 || tx < w.c0 || tx > w.c0 + 4) continue;
    const want = tx <= w.c0 + 1 ? null : tx >= w.c0 + 3 ? b : (ent.fl || null);
    if ((ent.fl || null) !== want) {
      if (ent === player) {                                   // 玩家換樓層：附近正在追你的怪物也會走樓梯跟過來
        for (const e of R.enemies) if (e.state === 'chase' && !e.follow && sameFloor(e, player) && dist(e, player) < 220) e.follow = { b, up: !!want, i: 0 };
        toast(want ? (b.basement ? '⬇ 下到地下室（很暗，小心牢房裡的怪物）' : '🏢 上到二樓（從窗戶可以看到、打到外面）') : '🏢 回到一樓'); beep(want ? (b.basement ? 300 : 520) : 360, .06, .05, 'triangle');
      }
      ent.fl = want;
    }
    return;
  }
}
// 走樓梯的路線（給怪物用）：上樓＝一樓入口 → 平台左邊 → 平台右邊 → 二樓出口；下樓反過來
function stairPath(b, up) {
  const { c0, r0 } = b.up.well, P = (cx, cy) => ({ x: cx * TILE, y: cy * TILE });
  const pts = [P(c0 + 1, r0 + 4.5), P(c0 + 1, r0 + .5), P(c0 + 4, r0 + .5), P(c0 + 4, r0 + 4.5)];
  return up ? pts : pts.reverse();
}
function nearestContainer() {
  let best = null, bd = 20;
  for (const c of floorContainers()) { const d = dist(c, player); if (d < bd) { bd = d; best = c; } }
  return best;
}
function nearestExtract() {                                 // 一般撤離點（綠圈）；地下室出口另外用 E 確認
  let best = null, bd = Infinity;
  for (const x of M.extracts) { if (x.hatch) continue; const d = dist(x, player); if (d < bd) { bd = d; best = x; } }
  return [best, bd];
}
// 地下室出口（原路返回）：靠近按 E → 確認框 → 確定才撤離；遊戲不暫停，被打或走開就自動關掉
const nearHatch = () => state === 'raid' && !R.ending && M.extracts.find(x => x.hatch && dist(x, player) < 24 && !player.fl);
function hatchAsk(on) {
  R.hatchAsk = on; $('hatchAsk').classList.toggle('hidden', !on);
  if (on) R.hatchHp = player.hp;
}
$('hatchYes').onclick = () => { if (R && R.hatchAsk && nearHatch()) { hatchAsk(false); endRaid(true); } };
$('hatchNo').onclick = () => hatchAsk(false);

function update(dt) {
  updatePlayer(dt);
  updateHatch(dt);                                           // 角色走出來之後，地下室出口的門慢慢關上
  // 冒煙的廢棄車：從引擎蓋冒出一團一團灰黑色的煙，往上飄、慢慢散開（只處理角色附近的車，省效能）
  for (const c of M.cars || []) {
    if (!c.smoke || Math.random() > dt * 7) continue;
    const ex = (c.x + (c.dir > 0 ? 1.6 : .4)) * TILE, ey = c.y * TILE + 6;     // 引擎蓋（車頭那一側）
    if (Math.abs(ex - player.x) > 320 || Math.abs(ey - player.y) > 220) continue;
    R.particles.push({ x: ex + rr(-3, 3), y: ey + rr(-2, 2), vx: rr(-6, 6), vy: rr(-22, -12), life: rr(1.2, 2), col: ['rgba(40,40,42,.55)', 'rgba(70,70,72,.45)', 'rgba(100,100,100,.35)'][rnd(3)], s: rnd(3) + 3 });
  }
  // 燃燒：持續扣血（每 0.5 秒結算一次，畫面不會一直晃）；翻滾不會滅火，要等它燒完
  const p = player;
  if (p.burn > 0) {
    p.burn -= dt; p.burnAcc = (p.burnAcc || 0) + BURN_DPS * dt;
    if (p.burnAcc >= BURN_DPS * .5) {
      p.hp -= p.burnAcc; p.burnAcc = 0; R.hurt = Math.max(R.hurt, .35);
      if (p.hp <= 0) { endRaid(false, '你被腐蝕黏液溶解了'); return; }
    }
    if (Math.random() < dt * 20) R.particles.push({ x: p.x + rr(-5, 5), y: p.y + rr(-8, 4), vx: rr(-8, 8), vy: rr(-30, -10), life: .35, col: ['#d8ff8a', '#8ae04a', '#3aa83a'][rnd(3)], s: 2 });   // 身上冒綠色的泡泡
    if (p.burn <= 0) { p.burn = 0; p.burnAcc = 0; }
  }
  for (const e of R.enemies) if (e.alive) updateEnemy(e, dt);
  R.enemies = R.enemies.filter(e => e.alive);
  // 敵人之間互相推開，避免疊在一起
  for (let i = 0; i < R.enemies.length; i++) for (let j = i + 1; j < R.enemies.length; j++) {
    const a = R.enemies[i], b = R.enemies[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (!sameFloor(a, b)) continue;                          // 不同樓層的不會互相推
    FLOOR = a.fl || null;
    if (d > 0 && d < m) { const k = (m - d) / 2 / d; moveEnt(a, -dx * k, -dy * k); moveEnt(b, dx * k, dy * k); }
  }
  // 敵人和玩家之間也有碰撞：敵人被推開，不會和玩家疊在同一個位置
  for (const e of R.enemies) {
    if (!sameFloor(e, player)) continue;
    FLOOR = e.fl || null;
    const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy), m = e.r + player.r + 1;
    if (d < m) {
      const nx = d > 0 ? dx / d : 1, ny = d > 0 ? dy / d : 0;
      moveEnt(e, nx * (m - d), ny * (m - d));
    }
  }
  updateBullets(dt);
  FLOOR = null;                                              // 投擲物、爆炸都在地面
  if (state !== 'raid') return;
  for (const q of R.particles) { if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; } q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }   // drag：碎片特效越飛越慢
  R.particles = R.particles.filter(q => q.life > 0);
  R.shake = Math.max(0, R.shake - dt * 12);
  R.hurt = Math.max(0, R.hurt - dt * 2.5);
  if (R.backHit) { R.backHit.t -= dt * 1.5; if (R.backHit.t <= 0) R.backHit = null; }   // 背後中彈的紅光慢慢消失
  R.flash = Math.max(0, R.flash - dt * .8);
  updateThrows(dt);
  if (state !== 'raid') return;   // 可能被自己的手榴彈炸死
  for (const f of R.floats) { f.t -= dt; f.y -= 12 * dt; }
  R.floats = R.floats.filter(f => f.t > 0);

  // 搜索：物品一件一件被翻出來，越值錢的翻越久
  const c = ui.loot;
  if (c) {
    if (dist(c, player) > 28) closeWindows();
    else if (c.found < c.items.length) {
      c.revealT += dt;
      // 天賦「眼明手快」；軍用物資箱翻比較久；金幣固定很快（0.2 秒，不看品質）
      const need = c.items[c.found].id === 'coin' ? .2 : (.35 + rarity(c.items[c.found]) * .3) * (c.kind === 'milcrate' ? 1.6 : 1) / (1 + TL('search') * .12);
      if (c.revealT >= need) { c.revealT = 0; c.found++; beep(rarity(c.items[c.found - 1]) >= 2 ? 1200 : 800, .04, .05, 'sine'); refreshPanels(); }
    }
  }
  // 撤離
  const [ex, ed] = nearestExtract();
  FLOOR = player.fl || null;                                 // 從玩家所在的樓層看（在二樓也可以從窗戶看到撤離點）
  if (ex && !ex.found && ed < VIEW - 20 && los(player.x, player.y, ex.x, ex.y)) {   // 第一次看到撤離點
    ex.found = true; toast('發現撤離點！已標記在地圖上（M）'); beep(880, .15, .08, 'sine');
  }
  if (ex && ed < 24) { R.extT += dt; if (R.extT >= extractTime()) { endRaid(true); return; } } else R.extT = 0;
  if (R.hatchAsk && (!nearHatch() || player.hp < R.hatchHp)) hatchAsk(false);   // 走開或被打 → 確認框自動關掉
}
const extractTime = () => 5 - TL('extract') * .6;   // 天賦「撤離老手」

// 投擲物：飛行 → 落地 → 引信時間到 → 生效
function updateThrows(dt) {
  const p = player, pow = 1 + TL('grenade') * .15;   // 天賦「爆破專家」
  for (const g of R.throws) {
    FLOOR = g.fl || null;                                      // 投擲物在哪一層（二樓丟的：在二樓飛、落在二樓）
    if (!g.landed) {
      g.t += dt;
      const k = Math.min(1, g.t / g.dur), nx = g.sx + (g.ex - g.sx) * k, ny = g.sy + (g.ey - g.sy) * k;
      const v = tileAt(nx, ny);
      if (g.fl && v === T_AIR) { g.fl = null; FLOOR = null; g.x = nx; g.y = ny; }   // 從二樓窗戶飛出去 → 掉到外面的地面上
      else if (solidMove(v) && !(g.fl && v === T_WIN)) g.landed = true;              // 撞到牆就停在牆前面（二樓的窗戶丟得出去）
      else { g.x = nx; g.y = ny; }
      if (!g.landed && k >= 1) g.landed = true;
      if (g.landed) {
        if (g.id === 'banana') { R.peels.push({ x: g.x, y: g.y, life: 30, fl: g.fl }); g.dead = true; }
        else g.fuse = THROWS[g.id].fuse;
      }
      continue;
    }
    g.fuse -= dt;
    if (g.fuse > 0) continue;
    g.dead = true;
    const S = THROWS[g.id];
    // 效果只在同一層（樓梯間裡上下層都算，和看得到、打得到的規則一樣）
    if (g.id === 'grenade') {
      sfxShot(.5, .4); R.shake = Math.max(R.shake, 6);
      for (let i = 0; i < 30; i++) R.particles.push({ x: g.x, y: g.y, vx: rr(-120, 120), vy: rr(-120, 120), life: rr(.2, .5), col: ['#ffd36b', '#ff8a30', '#ff4a20', '#555'][rnd(4)], s: 2 });
      for (let i = 0; i < 12; i++) R.decals.push({ x: g.x + rr(-14, 14), y: g.y + rr(-14, 14), c: '#1c1a18' });
      for (const e of R.enemies) {
        const d = dist(e, g);
        if (e.alive && d < S.radius && nearFloor(e, g) && los(g.x, g.y, e.x, e.y)) damageEnemy(e, S.dmg * pow * (1 - d / S.radius * .6), { vx: e.x - g.x, vy: e.y - g.y });
      }
      const dp = dist(p, g);
      if (dp < S.radius && nearFloor(p, g) && los(g.x, g.y, p.x, p.y)) damagePlayer(S.dmg * .6 * (1 - dp / S.radius * .6), g.x, g.y);
      for (const e of R.enemies) if (e.alive && dist(e, g) < 300 && sameFloor(e, g)) { e.state = 'chase'; e.lastX = g.x; e.lastY = g.y; e.lostT = 0; }
    } else if (g.id === 'flash') {
      beep(2400, .3, .12, 'sine');
      for (let i = 0; i < 16; i++) R.particles.push({ x: g.x, y: g.y, vx: rr(-90, 90), vy: rr(-90, 90), life: .25, col: '#fff', s: 2 });
      // 閃光彈：範圍內、看得到它的怪物「暈眩」1～3 秒（越靠近爆炸點越久），暈眩中不能動、不能攻擊；之後一段時間也看不到你
      for (const e of R.enemies) {
        const d = dist(e, g);
        if (!e.alive || d >= S.radius || !nearFloor(e, g) || !los(g.x, g.y, e.x, e.y)) continue;
        const st = (1 + 2 * (1 - d / S.radius)) * pow;          // 爆炸點 3 秒 → 範圍邊緣 1 秒（天賦「爆破專家」再加長）
        e.stun = Math.max(e.stun || 0, st); e.atkPh = null; e.windT = 0;
        e.blind = Math.max(e.blind || 0, S.dur * pow); e.state = 'chase'; e.seeT = 0;
        R.floats.push({ x: e.x, y: e.y - 12, text: `暈眩 ${st.toFixed(1)}s`, t: 1, col: '#e8f0ff' });
      }
      if (dist(p, g) < S.radius && nearFloor(p, g) && los(g.x, g.y, p.x, p.y)) R.flash = 1;   // 自己也會被閃到
    }
  }
  FLOOR = null;
  R.throws = R.throws.filter(g => !g.dead);
  // 香蕉皮：敵人踩到會滑倒（只有同一層的）
  for (const pl of R.peels) {
    pl.life -= dt;
    for (const e of R.enemies) if (e.alive && !(e.stun > 0) && dist(e, pl) < e.r + 3 && sameFloor(e, pl)) {
      e.stun = THROWS.banana.stun * pow; pl.life = 0; beep(500, .2, .06, 'triangle');
      R.floats.push({ x: e.x, y: e.y - 12, text: '滑倒！', t: 1, col: '#ffe27a' });
    }
  }
  R.peels = R.peels.filter(pl => pl.life > 0);
}

// ===== 轉場：黑幕縮成圍住角色的小圓圈 → 全黑；或反過來從小圓圈擴大 =====
// 轉場進行中：遊戲暫停（敵人不動、不會受傷）、不能操作
let TR = null;                                             // { kind: 'close' | 'open', t, onDone }
const IRIS_SMALL = 18;                                     // 圍住角色的小圓圈半徑（遊戲畫面像素）
const irisEl = $('iris'), ictx = irisEl.getContext('2d');
const ease = k => k * k * (3 - 2 * k);
function irisClose(onDone) { TR = { kind: 'close', t: 0, onDone }; irisEl.classList.remove('hidden'); }
function irisOpen(onDone, speed = 1) { TR = { kind: 'open', t: 0, onDone, speed }; irisEl.classList.remove('hidden'); }   // speed < 1：打開得比較慢
// 關 → 做事（換地圖）→ 開
function irisSwap(fn) { irisClose(() => { fn(); irisOpen(); }); }
function irisRadius(tr, max) {
  const t = tr.t;
  if (tr.kind === 'close') {                               // 0.5 秒縮到小圓圈 → 停 0.25 秒 → 0.2 秒縮到全黑
    if (t < .5) return max + (IRIS_SMALL - max) * ease(t / .5);
    if (t < .75) return IRIS_SMALL;
    return Math.max(0, IRIS_SMALL * (1 - (t - .75) / .2));
  }
  if (t < .2) return IRIS_SMALL * t / .2;                  // 0.2 秒打開小圓圈 → 停 0.25 秒 → 0.55 秒擴大到全畫面
  if (t < .45) return IRIS_SMALL;
  return IRIS_SMALL + (max - IRIS_SMALL) * ease(Math.min(1, (t - .45) / .55));
}
// ===== 第 196 項：進入野外的讀取畫面 =====
// 全黑 → 右下角主角往右跑（約 1 秒）＋「前往 ○○…」→ 主角和文字消失、只剩全黑 → 這時才產生地圖（會卡一下，但全黑看不出來）→ 圓圈打開
let LOAD = null;                                           // { id, name, t, gen }
const LOAD_TIME = 1;
function startLoading(id) { LOAD = { id, name: MAPS[id].name, t: 0, gen: 0 }; }
function drawLoading(dt) {
  const L = LOAD;
  const S = Math.max(1, irisEl.clientWidth * (window.devicePixelRatio || 1) / VW);
  const Wp = Math.round(VW * S), Hp = Math.round(VH * S);
  if (irisEl.width !== Wp || irisEl.height !== Hp) { irisEl.width = Wp; irisEl.height = Hp; }
  ictx.setTransform(1, 0, 0, 1, 0, 0);
  ictx.fillStyle = '#000'; ictx.fillRect(0, 0, Wp, Hp);
  if (L.t >= LOAD_TIME) {                                  // 跑完了：先畫一幀全黑，下一幀才產生地圖
    if (L.gen++ < 1) return;
    LOAD = null;
    startRaid(L.id);
    irisOpen();
    return;
  }
  L.t += dt;
  // 主角：先畫在遊戲畫面（被黑幕蓋住、看不到）的左上角，再放大 2 倍貼到黑幕的右下角
  const ph = L.t * 13;                                     // 跑步的節奏（比平常走路快）
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 40, 34);
  drawAnimal(20, 18, 0, 0, ANIMAL.fox, { mv: 1, ph });
  ctx.restore();
  const k = 2 * S, dx = Wp - 40 * k - 8 * S, dy = Hp - 34 * k - 6 * S;
  ictx.imageSmoothingEnabled = false;
  ictx.drawImage(cv, 0, 0, 40, 34, dx, dy, 40 * k, 34 * k);
  // 腳下的小揚塵：往後（左邊）飄、慢慢變淡
  for (let i = 0; i < 4; i++) {
    const a = ((L.t * 2.6 + i / 4) % 1);
    ictx.fillStyle = `rgba(170,160,140,${(.55 * (1 - a)).toFixed(2)})`;
    const s = Math.round((2 + a * 2) * k / 2);
    ictx.fillRect(dx + (12 - a * 14) * k, dy + (27 - a * 3 - (i % 2)) * k, s, s);
  }
  // 文字：「前往 ○○…」，後面的點一點一點跳出來
  const dots = '.'.repeat(1 + Math.floor(L.t * 4) % 3);   // . → .. → ...
  const tx = dx + 4 * k - 14 * S, ty = dy + 22 * k;        // 點點從這裡開始（文字靠右對齊到這裡，點點變多時文字不會跟著動）
  ictx.font = `${Math.round(11 * S)}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
  ictx.textBaseline = 'middle'; ictx.fillStyle = '#d8d0c0';
  ictx.textAlign = 'right'; ictx.fillText(`前往 ${L.name}`, tx - S, ty);
  ictx.textAlign = 'left'; ictx.fillText(dots, tx, ty);
}
function drawIris(dt) {
  if (!TR) { if (LOAD) drawLoading(dt); return; }
  TR.t += dt * (TR.speed || 1);
  const total = TR.kind === 'close' ? .95 : 1;
  const S = Math.max(1, irisEl.clientWidth * (window.devicePixelRatio || 1) / VW);
  const Wp = Math.round(VW * S), Hp = Math.round(VH * S);
  if (irisEl.width !== Wp || irisEl.height !== Hp) { irisEl.width = Wp; irisEl.height = Hp; }
  // 圓心：角色在畫面上的位置
  const cx = player ? player.x - cam.x : VW / 2, cy = player ? player.y - cam.y - 2 : VH / 2;
  const max = Math.hypot(Math.max(cx, VW - cx), Math.max(cy, VH - cy)) + 4;
  const r = irisRadius(TR, max);
  ictx.setTransform(S, 0, 0, S, 0, 0);
  ictx.clearRect(0, 0, VW, VH);
  ictx.fillStyle = '#000';
  ictx.beginPath(); ictx.rect(0, 0, VW, VH);
  if (r > 0) { ictx.moveTo(cx + r, cy); ictx.arc(cx, cy, r, 0, Math.PI * 2); }
  ictx.fill('evenodd');
  if (TR.t >= total) {
    const done = TR.onDone, kind = TR.kind;
    TR = null;
    if (kind === 'open') irisEl.classList.add('hidden');   // 關起來的那種：維持全黑，等下一步（換畫面／打開）
    if (done) done();
  }
}

// 結束出擊：先轉場（黑幕縮到角色身上），全黑之後才結算、顯示結算畫面
function endRaid(ok, reason) {
  if (state !== 'raid' || R.ending) return;
  R.ending = true; closeWindows(); wheelCancel(); hatchAsk(false);
  if (!ok) {                                                 // 倒地：先播約 1.2 秒的倒地動畫，再轉場到結算
    const p = player, from = R.lastHitA;
    p.hp = 0; p.healT = 0; p.reloadT = 0; p.rollT = 0;
    R.down = { t: 0, reason, dir: from != null ? from : p.aim + Math.PI, moved: 0, corrode: p.burn > 0 || /腐蝕/.test(reason || ''),
               face: Math.cos(from != null ? from : p.aim + Math.PI) > 0 ? 1 : -1, gunA: p.aim };
    R.shake = 6; R.white = 1; mouse.down = false;
    beep(160, .35, .12, 'sawtooth'); setTimeout(() => beep(90, .4, .1, 'sine'), 250);
    return;
  }
  irisClose(() => { finishRaid(ok, reason); irisEl.classList.add('hidden'); });
}
// 倒地動畫：閃白＋震動 → 前 0.4 秒慢動作 → 往被打的反方向踉蹌、側躺倒下（✕✕ 眼、槍掉在旁邊、地上一灘血／綠色黏液）
// → 畫面慢慢變灰 → 轉場。這段時間不能操作，敵人也停下來不再攻擊
function updateDown(dt) {
  const D = R.down, p = player;
  D.t += dt;
  const wdt = D.t < .4 ? dt * .3 : dt;                      // 慢動作
  if (D.t < .45 && D.moved < 7) {                            // 踉蹌：往被打的反方向退幾步
    const s = Math.min(7 - D.moved, 26 * wdt); D.moved += s;
    withFloor(p.fl, () => moveEnt(p, Math.cos(D.dir) * s, Math.sin(D.dir) * s));
  }
  for (const q of R.particles) { if (q.drag) { const k = Math.exp(-q.drag * wdt); q.vx *= k; q.vy *= k; } q.x += q.vx * wdt; q.y += q.vy * wdt; q.life -= wdt; }
  R.particles = R.particles.filter(q => q.life > 0);
  for (const f of R.floats) { f.t -= wdt; f.y -= 12 * wdt; }
  R.floats = R.floats.filter(f => f.t > 0);
  R.shake = Math.max(0, R.shake - dt * 10);
  R.hurt = Math.max(0, R.hurt - dt);
  R.white = Math.max(0, R.white - dt * 4);
  if (D.t >= 1.2 && !D.done) { D.done = true; irisClose(() => { finishRaid(false, D.reason); irisEl.classList.add('hidden'); }); }
}
function drawDowned(p) {
  const D = R.down, x = Math.round(p.x), y = Math.round(p.y), A = ANIMAL.fox, f = D.face;
  // 地上的一灘：慢慢擴大
  const pr = clamp((D.t - .35) / .8, 0, 1) * 9;
  if (pr > 0) {
    ctx.fillStyle = D.corrode ? 'rgba(70,170,50,.75)' : 'rgba(120,14,14,.8)';
    ctx.beginPath(); ctx.ellipse(x, y + 5, pr * 1.4, pr * .6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = D.corrode ? 'rgba(170,240,110,.5)' : 'rgba(170,40,40,.5)'; ctx.fillRect(x - pr * .6, y + 4, 3, 1);
  }
  // 掉在地上的槍
  const gx = Math.round(x + Math.cos(D.gunA) * 12), gy = Math.round(y + 6 + Math.sin(D.gunA) * 4);
  ctx.fillStyle = '#151515'; ctx.fillRect(gx - 4, gy, 9, 2); ctx.fillStyle = '#5a5a5a'; ctx.fillRect(gx - 3, gy, 7, 1);
  if (D.t < .35) { drawAnimal(p.x, p.y, D.dir + Math.PI, 0, A, { mv: 1, ph: D.t * 12 }); return; }   // 還在踉蹌
  // 側躺：身體橫著，頭朝倒下的方向，腳伸向另一邊
  const hx = x + f * 6, bx = x - 7;
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 11, y + 6, 23, 3);
  ctx.fillStyle = A.ol;
  ctx.fillRect(bx, y - 1, 14, 8);                            // 身體外框
  ctx.fillRect(hx - 4, y - 3, 10, 10);                       // 頭外框
  ctx.fillRect(x - f * 10 - 3, y - 2, 7, 6);                 // 尾巴外框
  ctx.fillStyle = A.fur; ctx.fillRect(x - f * 10 - 2, y - 1, 5, 4); ctx.fillStyle = A.belly; ctx.fillRect(x - f * 10 - (f > 0 ? 2 : -1), y, 2, 2);
  ctx.fillStyle = A.leg; ctx.fillRect(x - 4, y + 6, 2, 3); ctx.fillRect(x, y + 6, 2, 3);      // 腳
  ctx.fillStyle = A.fur; ctx.fillRect(bx + 1, y, 12, 6);
  ctx.fillStyle = A.belly; ctx.fillRect(bx + 4, y + 3, 6, 3);
  if (A.scarf) { ctx.fillStyle = A.scarf; ctx.fillRect(x + f * 2 - 1, y - 1, 2, 7); }
  ctx.fillStyle = A.fur; ctx.fillRect(hx - 3, y - 2, 8, 8);  // 頭
  ctx.fillStyle = '#2a1206'; ctx.fillRect(hx + (f > 0 ? 4 : -4), y - 4, 3, 2); ctx.fillRect(hx + (f > 0 ? 4 : -4), y + 4, 3, 2);   // 倒下的耳朵
  ctx.fillStyle = A.belly; ctx.fillRect(hx + (f > 0 ? 2 : -3), y + 1, 4, 3);                 // 口鼻
  ctx.fillStyle = '#111';
  for (const ey of [y - 1, y + 3]) {                         // ✕✕ 眼
    const ex = hx + (f > 0 ? 0 : 0);
    ctx.fillRect(ex - 1, ey - 1, 1, 1); ctx.fillRect(ex + 1, ey - 1, 1, 1); ctx.fillRect(ex, ey, 1, 1); ctx.fillRect(ex - 1, ey + 1, 1, 1); ctx.fillRect(ex + 1, ey + 1, 1, 1);
  }
}
// 倒地時的畫面效果：閃白、慢慢變灰（畫在遊戲畫面最上層）
function drawDownFx() {
  const D = R.down; if (!D) return;
  const g = clamp((D.t - .5) / .7, 0, 1);
  if (g > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${g})`; ctx.fillRect(0, 0, VW, VH); ctx.restore();
    ctx.fillStyle = `rgba(40,40,44,${g * .35})`; ctx.fillRect(0, 0, VW, VH);
  }
  if (R.white > 0) { ctx.fillStyle = `rgba(255,255,255,${R.white * .7})`; ctx.fillRect(0, 0, VW, VH); }
}
// 出擊結束（第 5 步拆成兩半）：settleRaid 算結果、改存檔；showRaidResult 只負責顯示結算畫面
function finishRaid(ok, reason) {
  if (state !== 'raid') return;
  const res = settleRaid(ok);
  writeSave();
  closeWindows();
  showRaidResult(ok, reason, res);
}
// 結算：帶回的東西寫回存檔（死亡就清空）、金幣入帳、任務進度、經驗值。回傳結算畫面要顯示的資料
function settleRaid(ok) {
  const p = player;
  const all = [...p.weapons.filter(Boolean), ...(p.pack ? [p.pack] : []), ...(p.med ? [p.med] : []), ...p.bag.filter(Boolean)];
  const val = all.reduce((s, it) => s + itemValue(it), 0);
  let coinsHome = 0;
  if (ok) {
    // 帶回來的金幣：從背包拿出來，存進錢包（1 枚＝$1）
    coinsHome = countOf(p.bag, 'coin'); takeFrom(p.bag, 'coin', coinsHome); save.money += coinsHome;
    save.loadout = loadoutFromPlayer(p); save.extracts++;
    questOnExtract();                                       // 任務進度（03b_quests.js）
  }
  else { save.loadout = loadoutEmpty(p.throwSel); wakeAtBed = true; }
  // 經驗值：撤離成功 +120；死亡只保留這場的一半
  const lvBefore = levelInfo(save.xp).lv;
  const gainXP = ok ? R.xp + 120 : Math.floor(R.xp / 2);
  save.xp += gainXP;
  const lvAfter = levelInfo(save.xp).lv;
  return { all, val, coinsHome, gainXP, lvBefore, lvAfter };
}
// 結算畫面
function showRaidResult(ok, reason, { all, val, coinsHome, gainXP, lvBefore, lvAfter }) {
  const secs = Math.round((performance.now() - R.startTime) / 1000);
  $('resultBox').innerHTML = `
    <h1 style="color:${ok ? '#7dff9a' : '#ff6b6b'}">${ok ? '撤離成功！' : '行動失敗'}</h1>
    <div class="sub">${ok ? '你帶著背包安全回到了藏身處。' : reason + '。身上所有物品都遺失了。'}</div>
    <p>地圖：${MAPS[R.mapId].name}　｜　用時 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒　｜　擊殺 ${R.kills}</p>
    ${ok && coinsHome ? `<p style="color:#e0c050">💰 帶回的金幣 +$${coinsHome}（已存進錢包）</p>` : ''}
    <p style="color:#9be8ff">經驗值 +${gainXP}${ok ? '（含撤離獎勵 120）' : '（死亡只保留一半）'}
      ${lvAfter > lvBefore ? `<br><b style="color:#ffe27a">⬆ 升級到 Lv${lvAfter}！獲得 ${lvAfter - lvBefore} 點天賦點（到地下室的藥水研究台研究）</b>` : ''}</p>
    <h3>${ok ? '帶回的物品' : '遺失的物品'}（總價值 $${val}）</h3>
    ${all.length ? `<div class="grid">${all.map(it => cellHTML(it)).join('')}</div>` : '<div class="sub">（什麼都沒有）</div>'}
    <p style="text-align:center;margin-top:16px"><button class="big" onclick="backToHideout()">返回藏身處</button></p>`;
  showScreen('result');
}
// 回到地下室：從角色身上的小圓圈擴大
// 第 195 項：死亡的話，改成在床邊醒來——圓圈打開得比較慢（像慢慢睜開眼睛），再出現一行提示
let wakeAtBed = false;
function backToHideout() {
  const bed = wakeAtBed; wakeAtBed = false;
  showScreen('hideout');
  if (bed) {
    player.x = BED_WAKE.x; player.y = BED_WAKE.y; player.aim = 0;
    irisOpen(() => toast('你在床邊醒來……身上的東西都不見了'), .5);
  } else irisOpen();
}
function showVictory() {   // 通關畫面
  $('resultBox').innerHTML = `
    <h1 style="color:#ffe27a">🚁 你逃離了這個地區！</h1>
    <div class="sub">直升機的螺旋槳聲越來越近。你帶著僅存的物資，離開了這片廢土。</div>
    <p>出擊 ${save.raids} 次　｜　成功撤離 ${save.extracts} 次　｜　總擊殺 ${save.kills}</p>
    <p style="text-align:center;margin-top:16px"><button class="big" onclick="backToHideout()">繼續自由遊玩</button></p>`;
  showScreen('result');
}

