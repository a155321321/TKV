'use strict';
// ===== 地圖產生：出生點、檢查站、撤離點、封鎖線、車輛、地下室出口（依序執行）（第 7 步從 genMap 的主流程搬出來，內容沒改）=====
// 每一段的開頭從 G（生成中的地圖）取出要用的變數；這一段新產生、後面步驟會用到的，在結尾放回 G。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

MG.placeContainers = function (G) {
  const { H, W, addContainer, get, rooms, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // 民房、小木屋裡放容器（每個有 50% 機率不放，讓物資少一點）
  for (const r of rooms) {
    const n = ri(1, Math.min(3, 1 + Math.floor(r.w * r.h / 12)));
    for (let i = 0; i < n; i++) if (Math.random() > .5) {
      if (Math.random() < .5) { addContainer('crate', r.x + rnd(r.w), r.y + rnd(r.h)); continue; }
      // 櫃子：大部分靠著牆放（房間最外圈的格子）；少數放在中間 → 會畫成倒下來的樣子
      const s = rnd(4), [cx, cy] = Math.random() < .15 ? [r.x + rnd(r.w), r.y + rnd(r.h)]
        : s === 0 ? [r.x + rnd(r.w), r.y] : s === 1 ? [r.x + rnd(r.w), r.y + r.h - 1] : s === 2 ? [r.x, r.y + rnd(r.h)] : [r.x + r.w - 1, r.y + rnd(r.h)];
      addContainer('cabinet', cx, cy);
    }
    if (Math.random() < 0.08) addContainer('safe', r.x + rnd(r.w), r.y + rnd(r.h));
  }
  // 戶外也散落一些木箱
  for (let i = 0; i < 5; i++) { const x = ri(2, W - 3), y = ri(2, H - 3); if (get(x, y) === T_G && zone[y * W + x] !== 3) addContainer('crate', x, y); }

};

MG.placeSpawn = function (G) {
  const { H, W, buildings, camp, containers, doors, fst, furn, get, guards, set } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // 出生點與撤離點：從幾個候選位置挑
  let spots = G.spotCand.map(s => s.slice());                 // 第 220 項：候選位置跟著小鎮的形狀（見 ctx.js）
  // 出生點／撤離點周圍要清空 5×5（＋地下室出口），不能挖到建築：
  //   壓到超市、辦公室、加油站商店、營地小木屋 → 這個候選位置不用；壓到民房、外圍小木屋 → 整棟拆掉（不留半棟）
  const touches = ([sx, sy], b) => sx + 3 >= b.x && sx - 3 <= b.x + b.w - 1 && sy + 3 >= b.y && sy - 3 <= b.y + b.h - 1;
  const keepB = b => b.type === 'market' || b.type === 'office' || b.type === 'shop' || b.type === 'warehouse' || b.type === 'police' || (camp && touches([W >> 1, H >> 1], b) && Math.abs(b.x - (W >> 1)) < 8);
  const okSpots = spots.filter(s => !buildings.some(b => keepB(b) && touches(s, b)));
  if (okSpots.length >= 2) spots = okSpots;
  for (const s of spots) for (let k = buildings.length - 1; k >= 0; k--) {
    const b = buildings[k];
    if (!touches(s, b) || keepB(b)) continue;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { set(x, y, T_G); fst[y * W + x] = 255; furn[y * W + x] = 0; doors.delete(x + ',' + y); }
    for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx >= b.x && containers[i].tx < b.x + b.w && containers[i].ty >= b.y && containers[i].ty < b.y + b.h) containers.splice(i, 1);
    for (let i = guards.length - 1; i >= 0; i--) if (inFootprint(b, guards[i].x, guards[i].y)) guards.splice(i, 1);
    buildings.splice(k, 1);
  }
  for (const [x, y] of spots) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, T_G);
  for (let i = containers.length - 1; i >= 0; i--) if (solidMove(get(containers[i].tx, containers[i].ty))) containers.splice(i, 1);
  for (let i = guards.length - 1; i >= 0; i--) if (solidMove(get(Math.floor(guards[i].x / TILE), Math.floor(guards[i].y / TILE)))) guards.splice(i, 1);
  // 櫃子類（櫃子、檔案櫃、冰箱）：旁邊有牆就靠著那面牆站好；旁邊沒牆 → 倒在地上（被翻倒的樣子）
  for (const c of containers) if (c.kind === 'cabinet' || c.kind === 'filing' || c.kind === 'fridge') {
    const w = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([dx, dy]) => get(c.tx + dx, c.ty + dy) === T_WALL);
    if (w) c.wall = w; else { c.fallen = true; c.fallDir = Math.random() < .5 ? -1 : 1; }
  }
  const si = rnd(spots.length);
  const spawn = { x: spots[si][0] * TILE + 8, y: spots[si][1] * TILE + 8 };
  const sTile = spots[si];
  Object.assign(G, { sTile, si, spawn, spots });   // 後面的步驟會用到
};

MG.placeCheckpoints = function (G) {
  const { H, W, addContainer, cars, containers, doors, furn, get, lamps, set, spots, t, theme, uturns, workLights, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 第 184 項：馬路碰到地圖邊界的地方＝封鎖小鎮的檢查站（只有新的小鎮）----
  //   最外面 2 格：橫躺的貨櫃把整條路（含人行道）擋住，兩旁再接幾個水泥護欄
  //   往裡面 3～5 格：沙包牆（一字形或 ㄇ 字形，只擋路中間，人行道留著可以繞到後面）、約 3 成在後面放軍用物資箱
  //   附近的裝飾（走得過去）：沙包、警告牌、倒下的交通錐、彈殼；一盞照明燈；地上有迴轉的輪胎痕
  if (theme === 'town' && ORGANIC) {
    const ok = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
    const freeT = (x, y) => ok(x, y) && (get(x, y) === T_G || get(x, y) === T_BUSH) && !doors.has(x + ',' + y);
    const clearC = (x, y) => { for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1); };
    const solidAt = (x, y, k) => { if (!freeT(x, y)) return false; clearC(x, y); set(x, y, T_FURN); furn[y * W + x] = k; return true; };
    const decoAt = (x, y, k) => { if (!ok(x, y) || get(x, y) !== T_G || furn[y * W + x]) return false; furn[y * W + x] = k; return true; };
    for (const side of ['n', 's', 'w', 'e']) {
      const L = side === 'n' || side === 's' ? W : H, hz = side === 'n' || side === 's';
      const P = (a, d) => side === 'n' ? [a, 1 + d] : side === 's' ? [a, H - 2 - d] : side === 'w' ? [1 + d, a] : [W - 2 - d, a];
      const Z = (a, d) => { const [x, y] = P(a, d); return ok(x, y) ? zone[y * W + x] : -1; };
      for (let a = 2; a < L - 2; a++) {
        if (Z(a, 0) !== 0 || Z(a - 1, 0) === 0) continue;                 // 一段馬路的開頭
        let a1 = a; while (a1 + 1 < L - 2 && Z(a1 + 1, 0) === 0) a1++;
        const ac = (a + a1) >> 1, [cx0, cy0] = P(ac, 0);
        if (a1 - a > 6 || spots.some(([sx, sy]) => Math.abs(sx - cx0) + Math.abs(sy - cy0) <= 10)) { a = a1; continue; }   // 出生點候選位置旁邊不蓋
        let s0 = a, s1 = a1;                                                // 往兩邊包含人行道，再多 1 格
        while (s0 - 1 > 1 && Z(s0 - 1, 0) === 1) s0--; while (s1 + 1 < L - 2 && Z(s1 + 1, 0) === 1) s1++;
        s0 = Math.max(2, s0 - 1); s1 = Math.min(L - 3, s1 + 1);
        // 路燈、車子：這一區不要
        for (let i = lamps.length - 1; i >= 0; i--) { const lx = Math.floor(lamps[i].x / TILE), ly = Math.floor(lamps[i].y / TILE); for (let d = 0; d <= 8; d++) for (let b = s0; b <= s1; b++) { const [x, y] = P(b, d); if (x === lx && y === ly) { lamps.splice(i, 1); d = 99; break; } } }
        for (let d = 0; d <= 6; d++) for (let b = s0; b <= s1; b++) { const [x, y] = P(b, d); if (get(x, y) === T_CAR) { const ci = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x)); if (ci >= 0) { set(cars[ci].x, y, T_G); set(cars[ci].x + 1, y, T_G); cars.splice(ci, 1); } } }
        // ① 貨櫃：一個長 5～6 格、深 2 格；相鄰的兩個用不同的編號（畫的時候分得開）
        let id = 0;
        for (let b = s0; b <= s1;) {
          let len = Math.min(s1 - b + 1, ri(5, 6)); if (s1 - b + 1 - len < 3) len = s1 - b + 1;   // 剩下不到 3 格就併進這一個（不會出現 1 格的小貨櫃）
          const k = (hz ? FURN.CONTAINER_H : FURN.CONTAINER_V) + (id++ % 2);   // +0 或 +1：同方向的兩種貨櫃（CONTAINER_H2、CONTAINER_V2）輪流
          for (let j = b; j < b + len; j++) for (const d of [0, 1]) solidAt(...P(j, d), k);
          b += len;
        }
        for (const [b0, dir] of [[s0 - 1, -1], [s1 + 1, 1]]) for (let j = 0, n = ri(1, 3); j < n; j++) solidAt(...P(b0 + dir * j, 0), FURN.JERSEY);   // 兩旁的水泥護欄
        // ② 沙包牆：路中間那幾格；一半是 ㄇ 字形（兩端往貨櫃那邊折一格）
        const wd = ri(4, 5);
        for (let b = a; b <= a1; b++) solidAt(...P(b, wd), FURN.SANDBAG_WALL);
        if (Math.random() < .5) { solidAt(...P(a, wd - 1), FURN.SANDBAG_WALL); solidAt(...P(a1, wd - 1), FURN.SANDBAG_WALL); }
        if (Math.random() < .3) { const [mx, my] = P(ac, wd - 2); if (freeT(mx, my)) addContainer('milcrate', mx, my); }
        // ③ 照明燈、裝飾
        for (const b of [s0 + 1, s1 - 1, a - 1, a1 + 1].sort(() => Math.random() - .5)) { const [x, y] = P(b, wd + 1); if (decoAt(x, y, FURN.WORK_LIGHT)) { workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); break; } }
        const rndSpot = (d0, d1) => P(ri(s0, s1), ri(d0, d1));
        for (let n = ri(2, 3), t = 0; n > 0 && t < 20; t++) if (decoAt(...rndSpot(wd + 1, wd + 4), FURN.SANDBAGS)) n--;   // 沙包
        for (let t = 0; t < 20; t++) if (decoAt(...P(Math.random() < .5 ? s0 : s1, ri(wd, wd + 3)), FURN.WARNING_SIGN)) break;   // 警告牌（路邊）
        for (let n = ri(1, 2), t = 0; n > 0 && t < 20; t++) if (decoAt(...P(ri(a, a1), ri(wd + 2, wd + 6)), FURN.FALLEN_CONE)) n--;   // 倒下的交通錐
        for (let n = ri(2, 3), t = 0; n > 0 && t < 20; t++) if (decoAt(...P(ri(a - 1, a1 + 1), wd + 1), FURN.SHELL_CASINGS)) n--;   // 彈殼
        // ④ 迴轉的輪胎痕：記下路中間、檢查站前面的位置
        const [ux, uy] = P(ac, wd + 4), [ix, iy] = side === 'n' ? [0, 1] : side === 's' ? [0, -1] : side === 'w' ? [1, 0] : [-1, 0];
        uturns.push({ x: ux * TILE + 8, y: uy * TILE + 8, ix, iy, r: (a1 - a + 1) * TILE / 2 - 4 });
        a = a1;
      }
    }
  }
};

MG.placeExtracts = function (G) {
  const { H, W, buildings, camp, get, noBarrier, policeArea, sTile, si, spots, theme, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 撤離點：2 個，隨機出現在空地上（空地、草地、停車場、院子；不在建築旁、不在路中間）----
  //   離出生點至少是地圖對角線的 45%，兩個撤離點彼此至少 30%；一開始就標在地圖上（found = true）
  const diag = Math.hypot(W, H);
  const inCamp = (x, y) => camp && x * TILE > camp.x - 48 && x * TILE < camp.x + camp.w + 48 && y * TILE > camp.y - 48 && y * TILE < camp.y + camp.h + 48;
  const openOK = (x, y) => {
    if (theme === 'town' && ![2, 3, 5, 6, 7].includes(zone[y * W + x])) return false;
    if (inCamp(x, y) || buildings.some(b => x >= b.x - 2 && x <= b.x + b.w + 1 && y >= b.y - 2 && y <= b.y + b.h + 1)) return false;
    // 第 176 項：不放在警察局停車場、倉庫貨場這種圍起來的地方
    if ([...noBarrier, ...policeArea].some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) return false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const v = get(x + dx, y + dy);
      if (!(v === T_G || (theme !== 'town' && v === T_TREE))) return false;   // 林場：周圍的樹等一下會砍掉
    }
    return true;
  };
  const extracts = [];
  for (let pass = 0; pass < 2 && extracts.length < 2; pass++) for (let k = 0; k < 6000 && extracts.length < 2; k++) {
    const x = ri(4, W - 5), y = ri(4, H - 5);
    if (Math.hypot(x - sTile[0], y - sTile[1]) < diag * (pass ? .3 : .45)) continue;   // 第二輪放寬一點
    if (extracts.some(e => Math.hypot(x - e.tx, y - e.ty) < diag * (pass ? .2 : .3))) continue;
    if (!openOK(x, y)) continue;
    extracts.push({ x: x * TILE + 8, y: y * TILE + 8, tx: x, ty: y, name: '撤離點', found: true });
  }
  if (!extracts.length) { const s = spots.filter((_, i) => i !== si).sort((a, b) => Math.hypot(b[0] - sTile[0], b[1] - sTile[1]) - Math.hypot(a[0] - sTile[0], a[1] - sTile[1]))[0]; extracts.push({ x: s[0] * TILE + 8, y: s[1] * TILE + 8, tx: s[0], ty: s[1], name: '撤離點', found: true }); }
  Object.assign(G, { extracts });   // 後面的步驟會用到
};

MG.placeBarriers = function (G) {
  const { COLS, H, ROWS, W, arrowDir, barLines, cars, containers, doors, extracts, furn, gapCore, gapTracks, get, guard, lamps, makeLine, noBarrier, noVeh, policeArea, putCar, sTile, set, spots, t, tapeLv, theme, workLights, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 封鎖線（第 139 項）：每個撤離點配一道，擋在出生點和它中間 ----
  //   撤離點主要在出生點的上下方 → 橫的線（沿橫向馬路）；主要在左右方 → 直的線（沿直向馬路）
  //   位置：出生點到撤離點 40%～60% 的地方，挑最近的那條馬路（兩道同方向時不會用同一條路）
  if (makeLine) {
    const used = { v: new Set(), h: new Set() };
    for (const e of extracts) {
      const dx = e.tx - sTile[0], dy = e.ty - sTile[1], orient = Math.abs(dy) >= Math.abs(dx) ? 'h' : 'v';
      const target = orient === 'h' ? sTile[1] + dy * rr(.4, .6) : sTile[0] + dx * rr(.4, .6);
      const n = orient === 'h' ? ROWS - 1 : COLS - 1, pos = k => orient === 'h' ? 2 + k * ROAD_PY + 10 : 2 + k * ROAD_PX + 12;
      const order = [...Array(n).keys()].filter(k => !used[orient].has(k) && !used[orient].has(k - 1) && !used[orient].has(k + 1)).sort((a, b) => Math.abs(pos(a) - target) - Math.abs(pos(b) - target));
      if (!order.length) continue;
      used[orient].add(order[0]); makeLine(orient, order[0], e);
    }
  }
  // ---- 第 182 項第三批：新路網的封鎖線 ----
  // 每個撤離點配一道，擋在出生點和它中間（40%～60% 的地方）。線不再沿著一條直的馬路，而是用「找路」的方式，
  // 從地圖的一邊找一條「最便宜」的線拉到另一邊：
  //   盡量待在目標的那一行／列附近、少轉彎；穿過馬路比較貴（所以會「橫切」馬路，不會沿著馬路走）
  //   不能穿過建築、門口旁邊、出生點／撤離點旁邊、倉庫貨場、警察局、菜園
  //   車子本來就擋路 → 可以直接當作線的一部分（不用換成拒馬）；樹不行（會被砍掉）
  // 缺口開在「有路跨過它」的地方（線橫切馬路的那 3 格），偶爾在空地上也開一個；其他規則（照明燈、沙包、門柱、警示帶、噴漆箭頭）和舊的一樣
  if (theme === 'town' && ORGANIC) {
    let runKind = Math.random() < .5 ? FURN.BARRICADE : FURN.JERSEY, runLeft = 0;
    const nextKind = () => { if (runLeft <= 0) { runKind = runKind === FURN.BARRICADE ? FURN.JERSEY : FURN.BARRICADE; runLeft = runKind === FURN.BARRICADE ? ri(5, 9) : ri(3, 5); } runLeft--; return runKind; };
    const removeCarAt = (x, y) => { const i = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x)); if (i >= 0) { set(cars[i].x, y, T_G); set(cars[i].x + 1, y, T_G); cars.splice(i, 1); } };
    const lampAt = new Set(lamps.map(l => Math.floor(l.x / TILE) + ',' + Math.floor(l.y / TILE)));
    const inBox = (x, y, list) => list.some(([a, b, c, d]) => x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= d + 1);
    const nearSpot = (x, y, r) => [...spots, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= r && Math.abs(y - sy) <= r);
    const nearDoorT = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (doors.has((x + dx) + ',' + (y + dy))) return true; return false; };
    const lineTiles = new Set();                                   // 已經畫好的封鎖線（第二道線不能穿過它，只能接到它上面）
    const carsToMove = [];                                         // 第 209 項：被封鎖線壓到的車子（排完線之後挪到旁邊）
    // 出生點這一側：從出生點走得到的範圍（已經畫好的封鎖線連缺口都當作牆）→ 第二道線一定畫在出生點這一側
    let side = null;
    const calcSide = () => {
      side = new Uint8Array(W * H); const q = [sTile]; side[sTile[1] * W + sTile[0]] = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || side[i] || lineTiles.has(i) || solidMove(t[i])) continue; side[i] = 1; q.push([nx, ny]); } }
    };
    const onSide = (x, y) => side[y * W + x] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => side[(y + b) * W + x + a]);
    // 這一格能不能當作線的一部分；回傳「代價」（Infinity＝不行）
    const cellCost = (x, y) => {
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return Infinity;
      const i = y * W + x, v = t[i], z = zone[i];
      if (lineTiles.has(i)) return Infinity;
      // 第 220 項：小鎮形狀外面的密林（牆）本身就擋住了 → 線可以穿過去（不排拒馬），而且比較便宜（線會貼著森林走）
      //   森林從出生點走不到，所以不看「是不是出生點這一側」
      if (v === T_WALL && G.land && !G.land[i] && x > 0 && y > 0 && x < W - 1 && y < H - 1) return nearSpot(x, y, 5) ? Infinity : .4;
      if (!onSide(x, y)) return Infinity;
      if (!(v === T_G || v === T_CAR || v === T_BUSH)) return Infinity;   // 樹不行：之後「保證走得到」的檢查可能會砍樹，線就會破洞
      if (z === 9 || lampAt.has(x + ',' + y) || nearDoorT(x, y) || nearSpot(x, y, 5) || inBox(x, y, noBarrier) || inBox(x, y, policeArea)) return Infinity;
      return z === 0 ? 4 : z === 1 ? 1.5 : 1;
    };
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // 找一道線：V＝直的線（從上拉到下），target＝想待的那一列／行
    const findLine = (V, target, avoid, far) => {                 // far：從另一邊開始拉（出生點那一側碰不到這一邊時）
      const s0 = far ? (V ? H - 2 : W - 2) : 1, g0 = far ? 1 : (V ? H - 2 : W - 2);
      const N = W * H * 4, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
      const heap = [];                                             // 簡單的二元堆積（每次拿出最便宜的）
      const push = (d, s) => { heap.push([d, s]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const dev = (x, y) => Math.abs((V ? x : y) - target) * .35 + (avoid ? avoid(x, y) : 0);
      for (let c = 1; c < (V ? W : H) - 1; c++) {                  // 起點：地圖的一邊（直的線＝上緣第 1 列）
        const x = V ? c : s0, y = V ? s0 : c, cc = cellCost(x, y); if (!isFinite(cc)) continue;
        const s = ((y * W + x) << 2) | (V ? 2 : 0); dist[s] = cc + dev(x, y); push(dist[s], s);
      }
      let goal = -1;
      while (heap.length) {
        const [d, s] = pop(); if (d > dist[s]) continue;
        const i = s >> 2, dir = s & 3, x = i % W, y = (i / W) | 0;
        if ((V ? y : x) === g0) { goal = s; break; }               // 到了另一邊
        // 第二道線：碰到第一道線也算到了（變成 T 字形，不會交叉成十字）
        if (DIRS.some(([dx, dy]) => lineTiles.has((y + dy) * W + x + dx)) && Math.abs((V ? y : x) - s0) > 3) { goal = s; break; }
        for (let k = 0; k < 4; k++) {
          const nx = x + DIRS[k][0], ny = y + DIRS[k][1], cc = cellCost(nx, ny); if (!isFinite(cc)) continue;
          const nd = d + cc + dev(nx, ny) + (k !== dir ? 2.5 : 0), ns = ((ny * W + nx) << 2) | k;
          if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = s; push(nd, ns); }
        }
      }
      if (goal < 0) return null;
      const path = []; for (let s = goal; s >= 0; s = prev[s]) path.push([(s >> 2) % W, ((s >> 2) / W) | 0]);
      return path.reverse();
    };
    const lines = [];
    for (const e of [...extracts, ...extracts, ...extracts]) {    // 每個撤離點最多試 3 次（已經被隔開的會直接跳過）
      if (e.hatch) continue;                                       // 地下室出口（就在出生點）不用配封鎖線
      calcSide();
      if (!side[e.ty * W + e.tx]) continue;                        // 已經被前一道線隔開了，不用再一道
      const dx = e.tx - sTile[0], dy = e.ty - sTile[1], V = Math.abs(dx) > Math.abs(dy);   // 撤離點在左右 → 直的線
      const target = V ? sTile[0] + dx * rr(.4, .6) : sTile[1] + dy * rr(.4, .6);
      const prevSame = lines.filter(l => l.V === V);
      const avoid = prevSame.length ? (x, y) => prevSame.some(l => Math.abs((V ? x : y) - l.target) < 16) ? 6 : 0 : null;   // 同方向的兩道線至少隔約 16 格
      const path = findLine(V, target, avoid, false) || findLine(V, target, avoid, true);
      if (!path || path.length < 10) continue;
      lines.push({ V, target }); barLines.push({ V, path, ex: [e.tx, e.ty] });
      // 出生點 → 撤離點的直線在哪裡穿過這道線（沿著線的座標）
      const tt = (V ? dx : dy) === 0 ? .5 : clamp((target - (V ? sTile[0] : sTile[1])) / (V ? dx : dy), 0, 1);
      const aStar = V ? sTile[1] + dy * tt : sTile[0] + dx * tt;
      const along = ([x, y]) => V ? y : x;
      // 可以開缺口的地方：連續 3 格是直的（沿著線的方向）、沒有樹和車擋著
      // 缺口兩旁（橫越線的方向，前後 2 格）也要走得過去（車子會被移走），不然缺口通到死角
      const perp = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
      const passOK = (x, y) => { const v = get(x, y); return (v === T_G || v === T_BUSH || v === T_CAR) && !lineTiles.has(y * W + x); };
      const straight = i => i > 2 && i < path.length - 3 && [-1, 0, 1].every(k => {
        const [x, y] = path[i + k];
        return (V ? x === path[i][0] : y === path[i][1]) && [T_G, T_CAR].includes(get(x, y)) && perp.every(([ox, oy]) => passOK(x + ox, y + oy) && passOK(x + 2 * ox, y + 2 * oy));
      });
      const roadC = [], lotC = [];
      path.forEach((p, i) => {
        if (!straight(i)) return;
        const zs = [-1, 0, 1].map(k => zone[path[i + k][1] * W + path[i + k][0]]);
        // 馬路缺口：要真的是「有路跨過線」——缺口前後（橫越線的方向）也是馬路，不是沿著馬路走的那一段
        const [px, py] = p, crossRoad = perp.every(([ox, oy]) => [1, 2].every(m => zone[(py + oy * m) * W + px + ox * m] === 0));
        if (zs.every(z => z === 0) && crossRoad) roadC.push(i);
        else if (zs.every(z => [2, 3, 5, 6, 7].includes(z))) {
          const [x, y] = p, o = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];   // 兩旁也要走得過去
          if (o.every(([ox, oy]) => get(x + ox, y + oy) === T_G && get(x + 2 * ox, y + 2 * oy) === T_G)) lotC.push(i);
        }
      });
      const gaps = [];                                             // 缺口中心（路徑上的第幾格）
      const farFromGaps = i => gaps.every(g => Math.abs(g - i) >= 10);
      const pick = (want, list) => { const c = list.filter(farFromGaps); if (!c.length) return false; gaps.push(c.reduce((a, b) => Math.abs(want(a)) <= Math.abs(want(b)) ? a : b)); return true; };
      // ① 出生點到撤離點的直線穿過的地方，附近一定有一個缺口（優先開在馬路上）
      const toStar = i => along(path[i]) - aStar;
      if (!pick(i => Math.abs(toStar(i)) <= 22 ? toStar(i) : 999 + Math.abs(toStar(i)), roadC)) pick(toStar, lotC);
      // ② 缺口之間、缺口到線的兩端最多隔約 45 格；最多 4 個
      for (let guard = 0; guard < 4 && gaps.length < 4; guard++) {
        const pts = [0, ...gaps.slice().sort((a, b) => a - b), path.length - 1];
        let worst = -1, wi = 1; for (let k = 1; k < pts.length; k++) if (pts[k] - pts[k - 1] > worst) { worst = pts[k] - pts[k - 1]; wi = k; }
        if (worst <= 45) break;
        const mid = (pts[wi] + pts[wi - 1]) / 2;
        if (!pick(i => i - mid, roadC.filter(i => i > pts[wi - 1] && i < pts[wi])) && !pick(i => i - mid, lotC.filter(i => i > pts[wi - 1] && i < pts[wi]))) break;
      }
      if (gaps.length < 2) pick(() => Math.random(), roadC.length ? roadC : lotC);
      if (gaps.length < 4 && Math.random() < .35) pick(() => Math.random(), lotC);   // 偶爾在空地上也開一個
      if (!gaps.length) continue;
      const gapIdx = new Set();
      for (const g of gaps) for (let k = -1; k <= 1; k++) gapIdx.add(g + k);
      // 先模擬一次：排上這道線之後，撤離點還走得到、而且不會關出一塊走不進去的死角（不然之後「保證走得到」會把線拆出洞）
      const reachN = blocked => {
        const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1; let n = 1;
        while (q.length) { const [x, y] = q.pop(); for (const [a, b] of DIRS) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || blocked.has(i)) continue;
          if (solidMove(t[i]) && !(t[i] === T_CAR && blocked.free.has(i))) continue; seen[i] = 1; n++; q.push([nx, ny]); } }
        return { n, seen };
      };
      const none = new Set(); none.free = new Set();
      const blocked = new Set(); blocked.free = new Set();
      path.forEach(([x, y], i) => { if (!gapIdx.has(i)) blocked.add(y * W + x); });
      for (const g of gaps) for (let k = -1; k <= 1; k++) { const [x, y] = path[g + k]; blocked.free.add(y * W + x); for (const [ox, oy] of perp) for (const m of [1, 2]) blocked.free.add((y + oy * m) * W + x + ox * m); }
      const before = reachN(none), after = reachN(blocked);
      if (!after.seen[e.ty * W + e.tx] || after.n < before.n - path.length - 5) { barLines.pop(); lines.pop(); continue; }
      // 缺口：3 格留空、附近不停車；記下來畫輪胎痕、地圖上的綠點；旁邊放照明燈＋沙包
      for (const g of gaps) {
        const [gx, gy] = path[g];
        for (let yy = gy - 3; yy <= gy + 3; yy++) for (let xx = gx - 3; xx <= gx + 3; xx++) {
          noVeh.add(xx + ',' + yy);
          if (Math.abs(xx - gx) <= 1 && Math.abs(yy - gy) <= 1 && get(xx, yy) === T_CAR) removeCarAt(xx, yy);
        }
        for (let k = -1; k <= 1; k++) {
          const [x, y] = path[g + k]; gapCore.add(x + ',' + y); if (get(x, y) === T_CAR) removeCarAt(x, y);
          for (const [ox, oy] of perp) for (const m of [1, 2]) if (get(x + ox * m, y + oy * m) === T_CAR) removeCarAt(x + ox * m, y + oy * m);
        }
        gapTracks.push({ V, c0: (V ? gx : gy) - 1, a0: (V ? gy : gx) - 1, n: 3 });   // 和舊的格式一樣：a＝沿著線、c＝橫越線（車子橫越線開過缺口）
        const side = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
        const spots = [];
        for (const k of [-2, 2, -3, 3]) if (path[g + k]) for (const [ox, oy] of side) spots.push([path[g + k][0] + ox, path[g + k][1] + oy]);
        spots.sort(() => Math.random() - .5);
        let lit = false, bags = 0;
        for (const [x, y] of spots) {
          if (get(x, y) !== T_G || furn[y * W + x] || lampAt.has(x + ',' + y)) continue;
          if (!lit) { furn[y * W + x] = FURN.WORK_LIGHT; workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); lit = true; }
          else if (bags < 2) { furn[y * W + x] = FURN.SANDBAGS; bags++; }
        }
        if (Math.random() < .6) {                                  // 檢查哨旁的車（停在線的一側、不擋缺口）
          const [ox, oy] = side[rnd(2)], [px, py] = path[Math.min(path.length - 1, g + 3)], cx = px + ox * 2, cy = py + oy * 2;
          if (get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !noVeh.has(cx + ',' + cy) && !noVeh.has((cx + 1) + ',' + cy)) putCar(cx, cy);
        }
      }
      // 排拒馬／護欄；樹、車子留著當線的一部分
      let arrowCnt = rnd(8);
      path.forEach(([x, y], i) => {
        lineTiles.add(y * W + x);
        if (gapIdx.has(i)) return;
        const v = get(x, y);
        if (v === T_TREE || v === T_WALL) return;               // 第 220 項：森林那一段不用排
        if (v === T_CAR) { const c = cars.find(c => c.y === y && (c.x === x || c.x + 1 === x)); if (c) carsToMove.push(c); removeCarAt(x, y); }   // 第 209 項：線經過的車子先移走（之後找附近的空位停回去），這格照樣排拒馬
        if (v === T_BUSH) set(x, y, T_G);
        for (let k = containers.length - 1; k >= 0; k--) if (containers[k].tx === x && containers[k].ty === y) containers.splice(k, 1);
        const pillar = [1, 2].some(k => gapIdx.has(i - k) || gapIdx.has(i + k));   // 缺口旁邊 2 格：護欄門柱
        set(x, y, T_FURN); furn[y * W + x] = pillar ? FURN.JERSEY : nextKind();
        // 警示帶越靠近缺口越密；每隔約 8 格一個噴漆箭頭，指向最近的缺口
        const ng = gaps.reduce((m, g) => Math.abs(g - i) < Math.abs(m - i) ? g : m, Infinity), d = Math.abs(ng - i);
        tapeLv[y * W + x] = d <= 5 ? 3 : d <= 11 ? 2 : d <= 20 ? 1 : 0;
        if (++arrowCnt >= 8 && d > 3 && isFinite(ng)) {
          arrowCnt = 0;
          if (Math.random() < .8) { const [nx, ny] = path[ng]; arrowDir[y * W + x] = V ? (ny < y ? 1 : 2) : (nx < x ? 3 : 4); }   // 1 上、2 下、3 左、4 右
        }
      });
    }
    // ---- 第 209 項：車子不要嵌在封鎖線裡 ----
    //   被線壓到的車子、緊貼著線（上下左右碰到拒馬／護欄）的車子 → 挪到附近（6 格內）的空位，同一種地面（馬路上的停回馬路）
    //   新位置：兩格都是空地、離線至少隔 1 格、不在缺口附近、不擋門口、沒有箱子；停下去之後出生點走得到的範圍不能變小、撤離點也要走得到
    //   真的找不到位置才拿掉
    const barAt = (x, y) => { const i = y * W + x; return t[i] === T_FURN && (furn[i] === FURN.BARRICADE || furn[i] === FURN.JERSEY); };
    const touchLine = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((r > 1 || !dx || !dy) && barAt(x + dx, y + dy)) return true; return false; };
    for (let k = cars.length - 1; k >= 0; k--) { const c = cars[k]; if (touchLine(c.x, c.y, 1) || touchLine(c.x + 1, c.y, 1)) { carsToMove.push(c); set(c.x, c.y, T_G); set(c.x + 1, c.y, T_G); cars.splice(k, 1); } }
    if (carsToMove.length) {
      const reach = () => {
        const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1; let n = 1;
        while (q.length) { const [x, y] = q.pop(); for (const [a, b] of DIRS) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || solidMove(t[i])) continue; seen[i] = 1; n++; q.push([nx, ny]); } }
        return { n, ok: extracts.every(e => seen[e.ty * W + e.tx]) };
      };
      let base = reach().n;
      const boxAt = (x, y) => containers.some(c => c.tx === x && c.ty === y);
      const spotOK = (x, y, z) => [x, x + 1].every(tx => get(tx, y) === T_G && zone[y * W + tx] === z && !furn[y * W + tx] && !touchLine(tx, y, 2) && !noVeh.has(tx + ',' + y) && !nearDoorT(tx, y) && !boxAt(tx, y) && !lampAt.has(tx + ',' + y));
      let moved = 0, dropped = 0;
      for (const c of carsToMove) {
        const z = zone[c.y * W + c.x]; let done = false;
        for (let r = 1; r <= 6 && !done; r++) for (let dy = -r; dy <= r && !done; dy++) for (let dx = -r; dx <= r && !done; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = c.x + dx, y = c.y + dy; if (x < 2 || y < 2 || x > W - 4 || y > H - 3 || !spotOK(x, y, z)) continue;
          set(x, y, T_CAR); set(x + 1, y, T_CAR);
          const rr2 = reach();
          if (!rr2.ok || rr2.n < base - 4) { set(x, y, T_G); set(x + 1, y, T_G); continue; }
          base = rr2.n; c.x = x; c.y = y; cars.push(c); done = true; moved++;
        }
        if (!done) dropped++;
      }
      G.carsMoved = moved; G.carsDropped = dropped;               // 測試用
    }
  }
};

MG.placeVehicles = function (G) {
  const { H, W, bigCars, cars, containers, extracts, get, nearDoor, noVeh, sTile, set, t, theme, tracks, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 公車、貨車（第 141 項）、停在路以外的車（第 142 項）：小鎮 ----
  // 每放一台就檢查：出生點走得到的範圍不能突然變小（不能把一塊地方關起來），撤離點也要走得到；不行就拿掉
  if (theme === 'town') {
    const reach = () => {                                    // 從出生點走得到幾格；撤離點都走得到嗎
      const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1; let n = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || solidMove(t[i])) continue; seen[i] = 1; n++; q.push([nx, ny]); } }
      return { n, ok: extracts.every(e => seen[e.ty * W + e.tx]) };
    };
    let base = reach().n;
    const near = (x, y) => [sTile, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= 4 && Math.abs(y - sy) <= 4);
    const tryPlace = (tiles, v, onPlace) => {                 // 放一台（tiles：佔的格子），不行就復原
      if (tiles.some(([x, y]) => get(x, y) !== T_G || nearDoor(x, y) || near(x, y) || noVeh.has(x + ',' + y))) return false;   // 第 170 項：不停在封鎖線缺口附近
      // 第 209 項：不緊貼著封鎖線（上下左右碰到拒馬／護欄就不停這裡）
      const barAt = (x, y) => { const i = y * W + x; return t[i] === T_FURN && (G.furn[i] === FURN.BARRICADE || G.furn[i] === FURN.JERSEY); };
      if (tiles.some(([x, y]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => barAt(x + a, y + b)))) return false;
      const tv = v.kind ? T_BIG : T_CAR;
      for (const [x, y] of tiles) set(x, y, tv);
      const r = reach();
      if (!r.ok || r.n < base - tiles.length - 2) { for (const [x, y] of tiles) set(x, y, T_G); return false; }
      base = r.n; onPlace(); return true;
    };
    const roadH = isRoadRow, roadV = isRoadCol;
    const addBig = (kind, len, onRoad, zones) => {
      for (let k = 0; k < 200; k++) {
        const vert = Math.random() < .5, x = ri(2, W - 3 - (vert ? 0 : len)), y = ri(2, H - 3 - (vert ? len : 0));
        const tiles = []; for (let i = 0; i < len; i++) tiles.push(vert ? [x, y + i] : [x + i, y]);
        // 第 182 項：新的路網沒有方格 → 改成看「這幾格兩旁也是路」（停在 3 格寬的路中間、順著路的方向）
        const z0 = (tx, ty) => zone[ty * W + tx] === 0;
        const onRoadOK = ORGANIC ? tiles.every(([tx, ty]) => z0(tx, ty) && (vert ? z0(tx - 1, ty) && z0(tx + 1, ty) : z0(tx, ty - 1) && z0(tx, ty + 1)))
                                 : tiles.every(([tx, ty]) => z0(tx, ty) && (vert ? roadV(tx) : roadH(ty)));
        if (onRoad ? !onRoadOK : !tiles.every(([tx, ty]) => zones.includes(zone[ty * W + tx]))) continue;
        const v = { kind, x, y, len, vert, dir: Math.random() < .5 ? 1 : -1, col: rnd(4), burnt: Math.random() < .25, open: kind === 'truck' && Math.random() < .3 };
        if (!tryPlace(tiles, v, () => bigCars.push(v))) continue;
        if (v.open) {                                        // 後門開著的貨車：貨櫃後面放一個可以搜的「貨櫃」
          const bx = vert ? x : (v.dir > 0 ? x - 1 : x + len), by = vert ? (v.dir > 0 ? y - 1 : y + len) : y;
          if (get(bx, by) === T_G) containers.push({ kind: 'cargo', name: CONTAINER_NAME.cargo, tx: bx, ty: by, x: bx * TILE + 8, y: by * TILE + 9, items: rollLoot('cargo'), found: 0, revealT: 0, opened: false });
          else v.open = false;
        }
        return;
      }
    };
    for (let k = ri(3, 5); k > 0; k--) addBig('bus', 4, true);
    for (let k = ri(5, 8); k > 0; k--) addBig('truck', 3, Math.random() < .5, [5, 6, 7]);
    // 停在路以外的汽車：院子、空地、工地、公園邊緣；草地上留一點車痕
    for (let k = 0, made = 0, want = ri(10, 15); k < 400 && made < want; k++) {
      const x = ri(2, W - 4), y = ri(2, H - 3), z = zone[y * W + x];
      if (![2, 3, 7].includes(z) || zone[y * W + x + 1] !== z) continue;
      const dir = Math.random() < .5 ? 1 : -1;
      if (tryPlace([[x, y], [x + 1, y]], {}, () => { cars.push({ x, y, dir, col: rnd(5), smoke: Math.random() < .1 }); if (z !== 7) tracks.push({ x, y, dir }); })) made++;
    }
  }
};

MG.clearAndConnect = function (G) {
  const { H, W, camp, extracts, furn, get, sTile, set, t } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // 撤離點周圍：小鎮清掉車子以外的雜物；林場清出圓形的林間空地（只砍樹，不動牆）
  for (const e of [{ tx: sTile[0], ty: sTile[1] }, ...extracts]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++)
    if (Math.hypot(dx, dy) <= 3.6 && get(e.tx + dx, e.ty + dy) === T_TREE) set(e.tx + dx, e.ty + dy, T_G);
  // 第 121 項：一叢一叢的樹 → 只留一部分變成「大樹」（樹幹 1 格＋上面 3×2 的樹冠），其他變成灌木叢（擋視線、不擋子彈、可以穿過去但比較慢）
  // 單獨一棵的樹照樣是大樹
  // 第 223 項：小鎮外面森林裡的樹不換（換成灌木會變成森林邊緣一個個方塊、可以走進去的小洞）
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (get(x, y) === T_TREE && !(G.land && !G.land[y * W + x])) {
    let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && get(x + a, y + b) === T_TREE) n++;
    if (n >= 2 && Math.random() < .65) set(x, y, T_BUSH);
  }
  // 保證走得到：從出生點走不到撤離點（或林場營地）的話，沿著最短的路把擋路的樹（或拒馬）拆出一條通道
  const targets = extracts.map(e => [e.tx, e.ty]);
  if (camp) targets.push([W >> 1, (H >> 1) - 5]);                   // 營地裡面（從北邊的入口進去）
  for (const tg of targets) carvePath(t, W, H, sTile, tg, furn);
};

MG.placeHatchSupply = function (G) {
  const { COLS, H, ROWS, W, cars, containers, extracts, furn, get, guards, policeArea, sTile, set, si, spawn, spots, theme, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // 地下室出口：出生點旁邊一個 3×2 格的水泥樓梯口（角色從這裡走出來，不會像突然空降）
  // 出生點在地圖上緣 → 出口蓋在出生點上面、開口朝下；在下緣 → 蓋在下面、開口朝上
  // 第 178 項：地下室出口只在土地／草皮上——出生點附近（6 格內）的馬路、人行道改成泥土地；出生點所在的那一段外圍整段都是郊外的地；上面停的車移走
  if (theme === 'town') {
    const [sx0, sy0] = spots[si], conv = new Set(), dz = Math.random() < .5 ? 7 : 2;
    // 第 182 項：新的小鎮生成只把人行道改成泥土，不動馬路（不然會把路切斷）
    const toDirt = (x, y, z) => { if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return; const i = y * W + x; if ((zone[i] === 1 || (zone[i] === 0 && !ORGANIC)) && (get(x, y) === T_G || get(x, y) === T_CAR)) { zone[i] = z; conv.add(i); } };
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) toDirt(sx0 + dx, sy0 + dy, 7);
    const rx0 = 2 + (COLS - 1) * ROAD_PX + 12, by0 = 2 + (ROWS - 1) * ROAD_PY + 10;
    if (sx0 >= rx0) { const gy = Math.max(0, Math.min(ROWS - 1, Math.floor((sy0 - 2) / ROAD_PY))); for (let y = 2 + gy * ROAD_PY; y <= 2 + gy * ROAD_PY + 12; y++) for (let x = rx0; x <= W - 2; x++) toDirt(x, y, dz); }
    if (sy0 >= by0) { const gx = Math.max(0, Math.min(COLS - 1, Math.floor((sx0 - 2) / ROAD_PX))); for (let x = 2 + gx * ROAD_PX; x <= 2 + gx * ROAD_PX + 14; x++) for (let y = by0; y <= H - 2; y++) toDirt(x, y, dz); }
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (conv.has(c.y * W + c.x) || conv.has(c.y * W + c.x + 1)) { set(c.x, c.y, T_G); set(c.x + 1, c.y, T_G); cars.splice(i, 1); } }
  }
  const [hx0, hy0] = spots[si], hatchUp = hy0 > H / 2;
  const hatch = { tx: hx0 - 1, ty: hatchUp ? hy0 + 1 : hy0 - 2, w: 3, h: 2, up: hatchUp };
  for (let y = hatch.ty; y < hatch.ty + 2; y++) for (let x = hatch.tx; x < hatch.tx + 3; x++) { set(x, y, T_FURN); furn[y * W + x] = FURN.HATCH; }
  for (let i = containers.length - 1; i >= 0; i--) if (get(containers[i].tx, containers[i].ty) === T_FURN && furn[containers[i].ty * W + containers[i].tx] === 11) containers.splice(i, 1);
  // 廢棄小鎮：可以從原路返回 → 地下室出口前面也是一個撤離點（門不會關）
  if (theme === 'town') extracts.push({ x: spawn.x, y: spawn.y, tx: sTile[0], ty: sTile[1], name: '地下室出口', found: true, hatch: true });
  // 出生點旁的補給箱：基本手槍＋手槍彈，避免死掉後什麼都沒有
  const sx = spots[si][0] + (spots[si][0] < W / 2 ? 2 : -2), sy = spots[si][1];
  containers.push({ kind: 'supply', name: CONTAINER_NAME.supply, tx: sx, ty: sy, x: sx * TILE + 8, y: sy * TILE + 9,
                    items: [makeItem('pistol_b'), makeItem('ammo_p', 30)], found: 0, revealT: 0, opened: false });
  // 守衛不要離出生點太近
  for (let i = guards.length - 1; i >= 0; i--) if (dist(guards[i], spawn) < 200) guards.splice(i, 1);
  // 第 157 項：警察局範圍裡只會有吐彈凝膠系（跳跳凝膠、晶盾獸、巨型晶殼獸不放在這裡）
  const inPolice = (px, py) => policeArea.some(([a, b, c, d]) => px >= a * TILE && px <= (c + 1) * TILE && py >= b * TILE && py <= (d + 1) * TILE);
  for (let i = guards.length - 1; i >= 0; i--) if (!['raider', 'spitlow'].includes(guards[i].type) && inPolice(guards[i].x, guards[i].y)) guards.splice(i, 1);

  Object.assign(G, { hatch });   // 後面的步驟會用到
};
