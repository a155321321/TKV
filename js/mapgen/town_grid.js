'use strict';
// ===== 地圖產生：舊的方格小鎮（?grid）（第 7 步從 genMap 的主流程搬出來，內容沒改）=====
// 每一段的開頭從 G（生成中的地圖）取出要用的變數；這一段新產生、後面步驟會用到的，在結尾放回 G。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 舊的方格生成（網址加 ?grid 才會用，第 182 項）。回傳畫封鎖線的方法（makeLine）
MG.townGrid = function (G) {
  const { COLS, ROWS, W, H, zone, furn, lamps, get, set, setZ, containers, buildings, doors, cars, putCar, noBarrier, noVeh, gapTracks, gapCore, tapeLv, arrowDir, workLights, noLamp, building, areaIs, addContainer, riotSpots, placeRiot, guard, furnishHouse, makeConstruction, makeGarden, makeGasStation, makeLot, makeMarket, makeOffice, makePark, makeParkingLot, makePolice, makeWarehouse } = G;   // 用到的共用變數、小工具（見 ctx.js）
    let makeLine = null;                                       // 封鎖線的畫法（等撤離點選好才畫）
    let extracts, sTile;   // 後面的步驟才會產生（makeLine 被呼叫時，由最後回傳的包裝函式從 G 填入；名稱相同的內部變數不受影響）
    // 小鎮：10x5 的街區，街區之間是馬路。每個街區外圈是人行道
    const LX = gx => 2 + gx * ROAD_PX, LY = gy => 2 + gy * ROAD_PY;   // 街區左上角（中間隔一條 3 格寬的馬路）
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++)
      for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) setZ(LX(gx) + x, LY(gy) + y, (x === 0 || y === 0 || x === 11 || y === 9) ? 1 : 2);
    makePark(LX(2), LY(1), 12 + ROAD_PX, 10 + ROAD_PY);        // 公園佔 2x2 個街區（中間原本的馬路也是公園）
    makeMarket(LX(4), LY(3), 12 + ROAD_PX, 10);               // 超市佔 2 個街區
    const used = new Set(['2,1', '3,1', '2,2', '3,2', '4,3', '5,3']), free = [];
    // 第 176 項：「受保護的路段」——大門正前方的那段路（含兩頭的路口），隨機拿掉路段、菜園四周改草地都不會動到它
    const protectSeg = new Set(['H4,3', 'H5,3']);              // 超市的正門（南邊）
    const segRect = key => { const V = key[0] === 'V', [gx, gy] = key.slice(1).split(',').map(Number);
      return V ? [LX(gx) + 12, LY(gy) - RW, LX(gx) + 11 + RW, LY(gy) + 9 + RW] : [LX(gx) - RW, LY(gy) + 10, LX(gx) + 11 + RW, LY(gy) + 9 + RW]; };
    const isProtTile = (x, y) => [...protectSeg].some(k => { const [a, b, c, d] = segRect(k); return x >= a && x <= c && y >= b && y <= d; });
    // 佔好幾個街區的區域（第 158、159 項）：找一塊 nx×ny 個街區都還沒用的地方；不要壓到出生點／撤離點的候選位置（地圖四個角、上下兩邊的中間）
    const spotXY = [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4], [W >> 1, 3], [W >> 1, H - 4]];
    const takeBlocks = (nx, ny, okFn = () => true) => {
      const cand = [];
      for (let gy = 0; gy + ny <= ROWS; gy++) for (let gx = 0; gx + nx <= COLS; gx++) {
        let ok = okFn(gx, gy);
        for (let j = 0; j < ny && ok; j++) for (let i = 0; i < nx && ok; i++) if (used.has((gx + i) + ',' + (gy + j))) ok = false;
        const x0 = LX(gx) - 5, y0 = LY(gy) - 5, x1 = LX(gx + nx - 1) + 16, y1 = LY(gy + ny - 1) + 14;
        if (ok && spotXY.some(([sx, sy]) => sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1)) ok = false;
        if (ok) cand.push([gx, gy]);
      }
      if (!cand.length) return null;
      const [gx, gy] = cand[rnd(cand.length)];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) used.add((gx + i) + ',' + (gy + j));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx - 1; i++) preGone.push('V' + (gx + i) + ',' + (gy + j));   // 中間的馬路變成這個區域的地
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx; i++) preGone.push('H' + (gx + i) + ',' + (gy + j));
      return [gx, gy];
    };
    const preGone = [];
    { // 廢棄大倉庫：2×2 或 3×2 個街區；鐵捲門朝南，所以南邊要接一條馬路（不能在最下面一排）
      let nx = Math.random() < .45 ? 3 : 2;
      let at = takeBlocks(nx, 2, (gx, gy) => gy + 2 < ROWS);
      if (!at && nx === 3) { nx = 2; at = takeBlocks(2, 2, (gx, gy) => gy + 2 < ROWS); }
      if (at) {
        // 第 176 項：大門只開在「外面那段路存在」的邊（西邊、東邊要不是地圖邊緣）；開了之後那一邊的路段全部受保護
        const [gx, gy] = at, segs = { s: [...Array(nx).keys()].map(i => 'H' + (gx + i) + ',' + (gy + 1)),
          w: gx > 0 ? [0, 1].map(j => 'V' + (gx - 1) + ',' + (gy + j)) : null, e: gx + nx < COLS ? [0, 1].map(j => 'V' + (gx + nx - 1) + ',' + (gy + j)) : null };
        const allowed = ['s', 'w', 'e'].filter(s => segs[s] && !segs[s].some(k => preGone.includes(k)));
        const gSide = makeWarehouse(LX(gx), LY(gy), nx * ROAD_PX - RW, 2 * ROAD_PY - RW, allowed.length ? allowed : ['s']);
        for (const k of segs[gSide] || segs.s) protectSeg.add(k);
      }
    }
    { // 第 157 項：警察局：2×2（4 個街區）或橫的 3×1（3 個街區）；正門朝南，所以南邊要接一條馬路（第 176 項：受保護）
      const four = Math.random() < .5;
      let at = four ? takeBlocks(2, 2, (gx, gy) => gy + 2 < ROWS) : takeBlocks(3, 1, (gx, gy) => gy + 1 < ROWS);
      if (at) {
        makePolice(LX(at[0]), LY(at[1]), four ? 2 * ROAD_PX - RW : 3 * ROAD_PX - RW, four ? 2 * ROAD_PY - RW : 10);
        for (let i = 0; i < (four ? 2 : 3); i++) protectSeg.add('H' + (at[0] + i) + ',' + (at[1] + (four ? 1 : 0)));
      }
    }
    for (let k = 0; k < 2; k++) {                             // 2 棟辦公室（各佔橫的 2 個街區）；第 176 項：正門在南邊 → 不放最下面一排、南邊的路受保護
      const at = takeBlocks(2, 1, (gx, gy) => gy + 1 < ROWS && !preGone.includes('H' + gx + ',' + gy) && !preGone.includes('H' + (gx + 1) + ',' + gy));
      if (at) { makeOffice(LX(at[0]), LY(at[1])); protectSeg.add('H' + at[0] + ',' + at[1]); protectSeg.add('H' + (at[0] + 1) + ',' + at[1]); }
    }
    {                                                         // 第 169 項：菜園，2×1 或 1×2 個街區；第 177 項：一張地圖只有 1 個
      // 第 176 項：只放在地圖最外圍（碰到地圖邊緣的街區）
      let horiz = Math.random() < .5, nx = horiz ? 2 : 1, ny = horiz ? 1 : 2;
      // 整塊都要在最外面一圈：橫的（2×1）只能貼著上、下邊；直的（1×2）只能貼著左、右邊；放不下就換另一個方向再找一次
      const edgeOK = (gx, gy) => horiz ? (gy === 0 || gy + ny === ROWS) : (gx === 0 || gx + nx === COLS);
      let at = takeBlocks(nx, ny, edgeOK);
      if (!at) { horiz = !horiz; nx = horiz ? 2 : 1; ny = horiz ? 1 : 2; at = takeBlocks(nx, ny, edgeOK); }
      if (at) {
      // 第 175 項：菜園四周的路段（上下左右緊鄰的馬路）也一起拿掉 → 變成一大片草地（不再被「拿掉路段」重新鋪成別的地面）；受保護的不拿
      const [gx0, gy0] = at, ring = [];
      for (let j = 0; j < ny; j++) { if (gx0 > 0) ring.push('V' + (gx0 - 1) + ',' + (gy0 + j)); if (gx0 + nx - 1 < COLS - 1) ring.push('V' + (gx0 + nx - 1) + ',' + (gy0 + j)); }
      for (let i = 0; i < nx; i++) { if (gy0 > 0) ring.push('H' + (gx0 + i) + ',' + (gy0 - 1)); if (gy0 + ny - 1 < ROWS - 1) ring.push('H' + (gx0 + i) + ',' + (gy0 + ny - 1)); }
      for (const kk of ring) if (!protectSeg.has(kk)) preGone.push(kk);
      makeGarden(LX(gx0), LY(gy0), horiz ? 2 * ROAD_PX - RW : 12, horiz ? 10 : 2 * ROAD_PY - RW, isProtTile);
      }
    }
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) if (!used.has(gx + ',' + gy)) free.push([gx, gy]);
    free.sort(() => Math.random() - .5);
    // 第 176 項：加油站、停車場——南邊要有路（出入口），那段路受保護
    const takeFree = () => { const i = free.findIndex(([gx, gy]) => gy + 1 < ROWS && !preGone.includes('H' + gx + ',' + gy)); const [gx, gy] = free.splice(i >= 0 ? i : 0, 1)[0]; if (gy + 1 < ROWS) protectSeg.add('H' + gx + ',' + gy); return [gx, gy]; };
    // 比較空曠的區域：拉長移動距離，但物資不多
    { const [gx, gy] = takeFree(); makeGasStation(LX(gx), LY(gy)); }
    { const [gx, gy] = takeFree(); makeParkingLot(LX(gx), LY(gy)); }
    { const [gx, gy] = free.shift(); makeConstruction(LX(gx), LY(gy)); }
    for (const [gx, gy] of free) {                            // 其他：第 161 項：約 34% 蓋民房、66% 是各種空地（民房數量減少一半）
      const lx = LX(gx), ly = LY(gy);
      if (Math.random() < .66) { makeLot(lx, ly); continue; }
      const bw = ri(6, 10), bh = ri(5, 8), bx = lx + 1 + rnd(10 - bw + 1), by = ly + 1 + rnd(8 - bh + 1);
      building(bx, by, bw, bh, 'house');
      furnishHouse(bx, by, bw, bh);
    }
    // ---- 道路變化：隨機拿掉幾段路，形成 T 字路口和轉角 ----
    // 一「段」路＝兩個路口之中的那一截。V(gx,gy)：街區 gx 和 gx+1 中間的直向路；H(gx,gy)：街區 gy 和 gy+1 中間的橫向路
    // 路口 (gx,gy) 在街區 gx 右邊、街區 gy 下面，連著：上 V(gx,gy)、下 V(gx,gy+1)、左 H(gx,gy)、右 H(gx+1,gy)
    const gone = new Set(['V2,1', 'V2,2', 'H2,1', 'H3,1', 'V4,3', ...preGone]);   // 本來就不是路（在公園、超市、倉庫、辦公室裡面）
    const degree = (gx, gy) => ['V' + gx + ',' + gy, 'V' + gx + ',' + (gy + 1), 'H' + gx + ',' + gy, 'H' + (gx + 1) + ',' + gy].filter(k => !gone.has(k)).length;
    const cand = [];
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS - 1; gx++) cand.push(['V', gx, gy]);
    for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS; gx++) cand.push(['H', gx, gy]);
    cand.sort(() => Math.random() - .5);
    let removed = 0; const target = ri(34, 42);              // 約 3 成的路段拿掉（8×9 街區全部約 127 段）→ T 字路口、轉角明顯變多
    for (const [k, gx, gy] of cand) {
      if (removed >= target) break;
      const key = k + gx + ',' + gy; if (gone.has(key) || protectSeg.has(key)) continue;   // 第 176 項：受保護的路段不拿
      // 這段路兩頭的路口（在最外圈的那頭不用檢查）
      const ends = k === 'V' ? [[gx, gy - 1], [gx, gy]].filter(([, y]) => y >= 0 && y < ROWS - 1)
                             : [[gx - 1, gy], [gx, gy]].filter(([x]) => x >= 0 && x < COLS - 1);
      gone.add(key);
      if (ends.some(([x, y]) => degree(x, y) < 2)) { gone.delete(key); continue; }   // 拿掉後路口只剩一條路 → 不拿
      removed++;
      const [sx, sy, sw, sh] = k === 'V' ? [LX(gx) + 12, LY(gy), RW, 10] : [LX(gx), LY(gy) + 10, 12, RW];
      // 拿掉的路變成什麼地面：看兩邊的街區——兩邊都是停車場／水泥地／工地泥土就鋪一樣的，其他鋪草皮
      // 兩邊街區靠這段路的人行道也換成同樣的地面 → 看起來是一整片連起來的空地
      const [ax, ay, bx2, by2] = k === 'V' ? [LX(gx) + 5, LY(gy) + 5, LX(gx + 1) + 5, LY(gy) + 5] : [LX(gx) + 5, LY(gy) + 5, LX(gx) + 5, LY(gy + 1) + 5];
      // 第 115 項：接兩邊街區的地面。兩邊一樣 → 整段鋪那一種；不一樣 → 從中間分開，各接各的（交界由「自然地面」做成不規則過渡）
      // 只有旁邊真的是公園才用公園草地；其他（院子、建築的街區）用院子／空地的地面
      const sideMat = z => (z === 5 || z === 6 || z === 7 || z === 3) ? z : z === 4 ? 3 : 2;
      const za = sideMat(zone[ay * W + ax]), zb = sideMat(zone[by2 * W + bx2]), mat = za === zb ? za : -1;
      for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) {
        const firstHalf = k === 'V' ? x < sx + sw / 2 : y < sy + sh / 2;   // 靠 A 街區（左／上）的那一半
        setZ(x, y, mat >= 0 ? mat : firstHalf ? za : zb);
      }
      const walk = k === 'V' ? [[LX(gx) + 11, LY(gy), 1, 10, za], [LX(gx + 1), LY(gy), 1, 10, zb]] : [[LX(gx), LY(gy) + 9, 12, 1, za], [LX(gx), LY(gy + 1), 12, 1, zb]];
      for (const [wx, wy, ww, wh, wz] of walk) for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) if (zone[y * W + x] === 1 && get(x, y) === T_G) setZ(x, y, wz);
      const parking = mat === 5;                              // 兩邊都是停車場：這段也畫停車格、停幾台車
      if (parking) {                                          // （停車場：保留舊程式，目前不用）
        const slots = [];
        for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x += 2) slots.push([x, y]);
        slots.sort(() => Math.random() - .5);
        let nCars = 0; const maxCars = ri(1, 3);
        for (const [x, y] of slots) {
          if (nCars >= maxCars) break;
          if (get(x, y) !== T_G || get(x + 1, y) !== T_G || get(x, y - 1) === T_CAR || get(x, y + 1) === T_CAR) continue;   // 不要上下疊在一起
          putCar(x, y); nCars++;
        }
      } else {                                                // 草地：偶爾長一棵樹／灌木，偶爾有木箱
        if (mat === 3 || (mat < 0 && (za === 3 || zb === 3))) for (let i = 0; i < ri(0, 1); i++) set(sx + rnd(sw), sy + rnd(sh), T_TREE);   // 只有接公園草地的會長樹
        if (Math.random() < .3) addContainer('crate', sx + rnd(sw), sy + rnd(sh));
      }
    }
    // 第 176 項：死路——路口只剩一條路接進來：盡頭那一邊排一排施工路障（裝飾，走得過去）；一條路都沒有的路口：變回空地
    for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS - 1; gx++) {
      const jx = LX(gx) + 12, jy = LY(gy) + 10;
      if (zone[(jy + 1) * W + jx + 1] !== 0) continue;                       // 這個路口已經不是馬路了（公園、倉庫…）
      const dirs = { N: !gone.has('V' + gx + ',' + gy) && gy >= 0, S: !gone.has('V' + gx + ',' + (gy + 1)), W: !gone.has('H' + gx + ',' + gy), E: !gone.has('H' + (gx + 1) + ',' + gy) };
      const open = Object.keys(dirs).filter(d => dirs[d]);
      if (open.length === 0) { for (let y = jy; y < jy + RW; y++) for (let x = jx; x < jx + RW; x++) if (get(x, y) === T_G) setZ(x, y, 2); continue; }
      if (open.length !== 1) continue;
      const d = open[0];                                                     // 只剩這一條：路障排在對面那一邊
      for (let k = 0; k < RW; k++) {
        const [x, y] = d === 'N' ? [jx + k, jy + 2] : d === 'S' ? [jx + k, jy] : d === 'W' ? [jx + 2, jy + k] : [jx, jy + k];
        if (get(x, y) === T_G && !furn[y * W + x]) furn[y * W + x] = FURN.ROADBLOCK;
      }
    }
    // 鎮暴警察：從超市、辦公室、公園裡隨機挑 2 個地方，各守 1 個軍用物資箱
    riotSpots.sort(() => Math.random() - .5).slice(0, 2).forEach(placeRiot);
    // 路燈：放在人行道的轉角
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++)
      for (const [x, y] of [[LX(gx), LY(gy)], [LX(gx) + 11, LY(gy)], [LX(gx), LY(gy) + 9], [LX(gx) + 11, LY(gy) + 9]])
        if (get(x, y) === T_G && zone[y * W + x] === 1) {
          // 第 176 項：旁邊（2 格內）真的有馬路才放（旁邊的路被拿掉的轉角不放）
          let road = false; for (let dy = -2; dy <= 2 && !road; dy++) for (let dx = -2; dx <= 2 && !road; dx++) if (zone[(y + dy) * W + x + dx] === 0 && get(x + dx, y + dy) !== T_WALL) road = true;
          if (!road) continue;
          // 第 160 項：倉庫、警察局的範圍裡不放路燈（只留外圍四個角）
          if (noLamp.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d && !((x === a || x === c) && (y === b || y === d)))) continue;
          // 第 155 項：晚上一半的路燈不會亮（off）；第 162 項：亮的裡面 10% 會閃爍（flicker）、10% 會噴電光（spark）
          const r = Math.random(), mode = r < .4 ? 'off' : r < .65 ? 'faulty' : 'on';   // 第 192 項
          lamps.push({ x: x * TILE + 8, y: y * TILE + 8, mode, seed: Math.random() * 100 });
        }
    // ---- 第 178 項：地圖最外圍——一段一段（一個街區長）隨機：約一半是馬路、一半是郊外的泥土地或草皮 ----
    //   左邊、上面原本 1 格的細條一律變成草皮；出生點附近另外在選好出生點之後再整理（地下室出口只在土地／草皮上）
    {
      const nat = (x0, y0, x1, y1, z) => { for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) if (zone[y * W + x] === 0 && get(x, y) === T_G) setZ(x, y, z); };
      nat(1, 1, 1, H - 2, 2); nat(1, 1, W - 2, 1, 2);                          // 左邊、上面的細條
      const rx0 = LX(COLS - 1) + 12, by0 = LY(ROWS - 1) + 10;
      for (let gy = 0; gy < ROWS; gy++) if (Math.random() < .5) nat(rx0, gy ? LY(gy) : 1, W - 2, gy === ROWS - 1 ? by0 - 1 : LY(gy) + 12, Math.random() < .5 ? 2 : 7);   // 右邊
      for (let gx = 0; gx < COLS; gx++) if (Math.random() < .5) nat(gx ? LX(gx) : 1, by0, gx === COLS - 1 ? W - 2 : LX(gx) + 14, H - 2, Math.random() < .5 ? 2 : 7);   // 下面（含右下角）
    }
    // 馬路上的廢棄車輛（可以當掩體）
    for (let i = 0; i < 100; i++) {                         // 地圖變寬，路上的車也多一點（+50%）
      const x = ri(2, W - 4), y = ri(2, H - 3);
      if (zone[y * W + x] === 0 && zone[y * W + x + 1] === 0 && areaIs(x - 1, y - 1, 4, 3, T_G)) putCar(x, y);
    }
    // ---- 封鎖線：沿著一條直向的馬路，從地圖上緣一路排到下緣（拒馬＋水泥護欄），只在城鎮中間的 2 個路口留缺口 ----
    // 外圍道路一定會被切斷 → 必須轉進城鎮、從缺口（檢查哨）通過。左右各挑一條路，兩條封鎖線把小鎮分成三區
    // 放一格拒馬／護欄（擋在上面的箱子拿掉，不然封鎖線會有洞）
    // 拒馬、護欄「一段一段」排：拒馬連續 5～9 格、護欄連續 3～5 格，輪流（不會一格一格交錯）
    let runKind = Math.random() < .5 ? FURN.BARRICADE : FURN.JERSEY, runLeft = 0;
    const nextKind = () => {
      if (runLeft <= 0) { runKind = runKind === FURN.BARRICADE ? FURN.JERSEY : FURN.BARRICADE; runLeft = runKind === FURN.BARRICADE ? ri(5, 9) : ri(3, 5); }
      runLeft--; return runKind;
    };
    const barrier = (x, y, force) => {                       // force：指定種類（檢查哨的門柱＝護欄）
      if (get(x, y) !== T_G) return;
      if (noBarrier.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) return;   // 倉庫的貨場裡不放（鐵網本身就是一道牆）
      if (gapCore.has(x + ',' + y)) return;                    // 第 170 項：別條封鎖線的缺口裡不放
      if (furn[y * W + x] === FURN.WORK_LIGHT) return;                      // 第 173 項：檢查哨的照明燈留著
      for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1);
      set(x, y, T_FURN); furn[y * W + x] = force || nextKind();
    };
    const removeCarAt = (x, y) => {                          // 拿掉佔到 (x, y) 的整台車
      const i = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x));
      if (i >= 0) { set(cars[i].x, y, T_G); set(cars[i].x + 1, y, T_G); cars.splice(i, 1); }
    };
    // 在建築的某一面牆上開一個 2 格的門（side：2 左、3 右、0 上、1 下）；門內側擋到的家具拿掉
    const addDoor = (b, side) => {
      const horiz = side < 2, x = side === 2 ? b.x : side === 3 ? b.x + b.w - 1 : b.x + 1 + rnd(b.w - 3), y = side === 0 ? b.y : side === 1 ? b.y + b.h - 1 : b.y + 1 + rnd(b.h - 3);
      for (const k of [0, 1]) {
        const dx = horiz ? x + k : x, dy = horiz ? y : y + k, ix = dx + (side === 2 ? 1 : side === 3 ? -1 : 0), iy = dy + (side === 0 ? 1 : side === 1 ? -1 : 0);
        const ox = dx + (side === 2 ? -1 : side === 3 ? 1 : 0), oy = dy + (side === 0 ? -1 : side === 1 ? 1 : 0);
        set(dx, dy, T_FLOOR); doors.add(dx + ',' + dy);
        if (get(ix, iy) === T_FURN) { set(ix, iy, T_FLOOR); furn[iy * W + ix] = 0; }
        if (solidMove(get(ox, oy)) && get(ox, oy) !== T_WALL) { removeCarAt(ox, oy); if (get(ox, oy) !== T_G) set(ox, oy, T_G); }
      }
    };
    const hasDoor = (b, side) => [...doors].some(s => { const [x, y] = s.split(',').map(Number);
      return side === 2 ? x === b.x && y > b.y && y < b.y + b.h - 1 : side === 3 ? x === b.x + b.w - 1 && y > b.y && y < b.y + b.h - 1
           : side === 0 ? y === b.y && x > b.x && x < b.x + b.w - 1 : y === b.y + b.h - 1 && x > b.x && x < b.x + b.w - 1; });
    // ---- 封鎖線（第 139 項）：方向依照出生點和撤離點決定，所以這裡只先「準備好畫一道線的方法」，等撤離點選好再畫 ----
    // 一道線沿著一條馬路，從地圖一邊排到另一邊，留 2 個出入口（從三種裡隨機挑兩種）：
    //   路口：在路口留 2 格缺口（旁邊停車當檢查哨）
    //   空地：在旁邊是空地／院子的那一段留 2 格缺口
    //   穿過建築：線轉彎接到旁邊一棟建築的牆上 → 要從一個門進、另一個門出
    // 寫法：用「沿著線的座標 a」和「垂直方向的座標 c」來寫，直的線 a＝y、c＝x；橫的線 a＝x、c＝y（同一套程式兩個方向都能用）
    makeLine = (orient, idx, target) => {
      const V = orient === 'v';
      const P = (a, c) => V ? [c, a] : [a, c];                           // (a, c) → (x, y)
      const G = (a, c) => get(...P(a, c));
      const c0 = V ? LX(idx) + 12 : LY(idx) + 10;                         // 這條馬路靠前面的那一行／列
      const N = V ? ROWS : COLS, L0 = V ? LY : LX, LOT = V ? 10 : 12;     // 沿著線方向有幾個街區、街區起點、街區長度
      const amax = V ? H : W;
      const skip = new Set(), gaps = new Set();
      // 第 170 項：缺口（從第 a0 排開始、n 排寬）和前後 2 排、線兩旁各 1 格：拿掉已經停的車，之後放的公車、貨車、貨櫃、家具也不能放這裡；記下來畫輪胎痕
      const keepClear = (a0, n) => {
        for (let aa = a0 - 2; aa < a0 + n + 2; aa++) for (let cc = c0 - 1; cc <= c0 + RW; cc++) {
          const [x, y] = P(aa, cc); noVeh.add(x + ',' + y);
          if (aa >= a0 - 1 && aa <= a0 + n && cc >= c0 && cc < c0 + RW) removeCarAt(x, y);
          if (aa >= a0 && aa < a0 + n && cc >= c0 && cc < c0 + RW) {             // 缺口本身：別條封鎖線的拒馬也不能擋在這裡
            gapCore.add(x + ',' + y);
            if (get(x, y) === T_FURN && (furn[y * W + x] === FURN.BARRICADE || furn[y * W + x] === FURN.JERSEY)) { set(x, y, T_G); furn[y * W + x] = 0; }
          }
        }
        gapTracks.push({ V, c0, a0, n });
        gapCenters.push(a0 + n / 2);
        // 第 173 項：缺口旁邊的檢查哨——一盞工地照明燈（晚上亮著、遠遠就看得到一團光）＋沙包（裝飾，不擋路）
        const spots = [[a0 - 1, c0 - 1], [a0 + n, c0 - 1], [a0 - 1, c0 + RW], [a0 + n, c0 + RW], [a0 - 2, c0 - 1], [a0 + n + 1, c0 + RW]].sort(() => Math.random() - .5);
        let lit = false, bags = 0;
        for (const [aa, cc] of spots) {
          const [x, y] = P(aa, cc); if (get(x, y) !== T_G || furn[y * W + x]) continue;
          if (!lit) { furn[y * W + x] = FURN.WORK_LIGHT; workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); lit = true; }
          else if (bags < 2) { furn[y * W + x] = FURN.SANDBAGS; bags++; }
        }
      };
      const gapCenters = [];                                              // 這道線所有缺口的中心（沿著線的座標 a）
      // 第 173 項：出生點 → 撤離點的直線，在哪裡穿過這道線（沿著線的座標）
      const aStar = (() => {
        const sx = sTile[0], sy = sTile[1], ex = target ? target.tx : sx, ey = target ? target.ty : sy;
        const s0 = V ? sx : sy, s1 = V ? ex : ey, b0 = V ? sy : sx, b1 = V ? ey : ex;
        const tt = s1 === s0 ? .5 : clamp((c0 + 1 - s0) / (s1 - s0), 0, 1);
        return b0 + (b1 - b0) * tt;
      })();
      const junctions = [...Array(N - 1).keys()].sort(() => Math.random() - .5);
      // 在某個路口開一個 3 格的缺口：near＝想要靠近的位置（沒給就隨機）；要是真的路口、而且不能太靠近已經有的缺口／建築通道
      const realJ = gg => [0, 1, 2].every(d => [0, 1, 2].every(r => { const [x, y] = P(gg + d, c0 + r); return zone[y * W + x] === 0 && get(x, y) !== T_WALL; }));
      const junctionGap = near => {
        const cand = junctions.filter(j => { const gg = L0(j) + LOT; return realJ(gg) && ![-3, -2, -1, 0, 1, 2, 3, 4, 5].some(d => skip.has(gg + d)); });
        if (!cand.length) return false;
        const j = near == null ? cand[0] : cand.reduce((a, b) => Math.abs(L0(a) + LOT + 1 - near) <= Math.abs(L0(b) + LOT + 1 - near) ? a : b);
        junctions.splice(junctions.indexOf(j), 1);
        const g = L0(j) + LOT;
        for (let aa = g; aa < g + RW; aa++) { skip.add(aa); gaps.add(aa); }   // 整個路口（3×3）都留空
        keepClear(g, RW);
        const [cx, cy] = V ? [c0 + RW, g - 1] : [g - 3, c0 + RW];        // 檢查哨旁的車
        if (Math.random() < .7 && get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !noVeh.has(cx + ',' + cy) && !noVeh.has((cx + 1) + ',' + cy)) putCar(cx, cy);
        return true;
      };
      const kinds = ['junction', 'lot', 'building'].sort(() => Math.random() - .5).slice(0, ri(2, 3));   // 第 173 項：2～3 種缺口
      for (const kind of kinds) {
        let done = false;
        if (kind === 'building') {
          // 找一棟緊鄰這條路（左右／上下 4 格內）的民房／辦公室，用它的牆當作線的一部分
          const lo = b => V ? b.x : b.y, hi = b => V ? b.x + b.w - 1 : b.y + b.h - 1, a0 = b => V ? b.y : b.x, a1 = b => V ? b.y + b.h - 1 : b.x + b.w - 1;
          const cand = buildings.filter(b => (b.type === 'house' || b.type === 'office') && b.h >= 5 && !b.passage &&
            ((lo(b) > c0 && lo(b) <= c0 + 4) || (hi(b) < c0 && hi(b) >= c0 - 4)) && ![...skip].some(a => a >= a0(b) && a <= a1(b)));
          const b = cand[rnd(cand.length)];
          if (b) {
            const after = lo(b) > c0;                                     // 建築在線的右邊／下面
            const near = V ? (after ? 2 : 3) : (after ? 0 : 1), far = V ? (after ? 3 : 2) : (after ? 1 : 0);
            b.passage = true;                                             // 封鎖線要穿過的建築：不蓋二樓
            for (const aa of [a0(b), a1(b)]) {                            // 建築的兩端：從馬路一路排到建築的牆
              const seg = Math.random() < .5 ? 13 : 12;
              const cs = after ? c0 : hi(b) + 1, ce = after ? lo(b) - 1 : c0 + RW - 1;
              for (let cc = Math.min(cs, ce); cc <= Math.max(cs, ce); cc++) barrier(...P(aa, cc), seg);
            }
            for (let a = a0(b) + 1; a < a1(b); a++) skip.add(a);
            for (const a of [a0(b), a1(b)]) skip.add(-1 - a);
            if (!hasDoor(b, near)) addDoor(b, near);
            if (!hasDoor(b, far) && !hasDoor(b, V ? 0 : 2) && !hasDoor(b, V ? 1 : 3)) addDoor(b, far);
            for (let k = 0; k < 30; k++) { const tx = b.x + 1 + rnd(b.w - 2), ty = b.y + 1 + rnd(b.h - 2); if (get(tx, ty) === T_FLOOR && !doors.has(tx + ',' + ty)) { addContainer(Math.random() < .5 ? 'safe' : 'milcrate', tx, ty); break; } }
            gapCenters.push((a0(b) + a1(b)) / 2);
            done = true;
          }
        }
        if (!done && kind === 'lot') {                                    // 兩側都是空地的一段（不是路口）
          // 第 170 項：缺口改成 3 格寬（原本 2 格）
          const as = [];
          for (let g = 0; g < N; g++) for (let a = L0(g) + 2; a <= L0(g) + LOT - 5; a++)
            if ([0, 1, 2].every(d => G(a + d, c0 - 1) === T_G && G(a + d, c0 + RW) === T_G && !skip.has(a + d))) as.push(a);
          if (as.length) { const a = as[rnd(as.length)]; for (const aa of [a, a + 1, a + 2]) { skip.add(aa); gaps.add(aa); } keepClear(a, 3); done = true; }
        }
        if (!done) junctionGap(null);                                     // 路口（第 170 項：要是真的路口——不在公園、倉庫、警察局這些蓋掉馬路的地方裡面）
      }
      // 第 173 項：缺口的位置不要太隨機
      //   ① 出生點到撤離點的直線穿過這道線的地方，2 個街區內一定有一個缺口（往目標走的時候自然會撞見）
      const BLK = LOT + RW;
      if (!gapCenters.some(a => Math.abs(a - aStar) <= 2 * BLK)) junctionGap(aStar);
      //   ② 缺口和缺口之間、缺口到地圖邊緣，最多隔 3 個街區（不會整條線只有兩端有缺口）；最多 4 個缺口
      for (let guard = 0; guard < 4 && gapCenters.length < 4; guard++) {
        const pts = [0, ...gapCenters.slice().sort((p, q) => p - q), amax];
        let worst = -1, wi = 0; for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > worst) { worst = pts[i] - pts[i - 1]; wi = i; }
        if (worst <= 3 * BLK) break;
        if (!junctionGap((pts[wi] + pts[wi - 1]) / 2)) break;
      }
      // 繞道（第 126 項）：線從馬路轉進旁邊的空地／院子，走一段再轉回來（L 形、ㄈ 字形）；碰到建築、車子、家具、門、出生點、撤離點就不繞
      const nearSpot = (x, y) => [sTile, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= 4 && Math.abs(y - sy) <= 4);
      for (let tries = 0, made = 0, want = ri(1, 2); tries < 12 && made < want; tries++) {
        const g = rnd(N), side = Math.random() < .5 ? 1 : -1;
        const ya = L0(g) + 1 + rnd(2), yb = L0(g) + LOT - 4 + rnd(3), xd = side > 0 ? c0 + (V ? ri(5, 9) : ri(4, 7)) : c0 - (V ? ri(4, 8) : ri(3, 6));
        if (ya < 2 || yb > amax - 3) continue;
        let clash = false;
        for (let a = ya - 2; a <= yb + 2 && !clash; a++) if (skip.has(a) || skip.has(-1 - a)) clash = true;
        const path = [];
        for (let cc = Math.min(c0, xd); cc <= Math.max(c0, xd); cc++) { path.push(P(ya, cc)); path.push(P(yb, cc)); }
        for (let a = ya + 1; a < yb; a++) path.push(P(a, xd));
        for (const [px, py] of path) { const v = get(px, py); if (!(v === T_G || v === T_TREE || v === T_BUSH) || doors.has(px + ',' + py) || nearSpot(px, py)) { clash = true; break; } }
        if (clash) continue;
        const seg = Math.random() < .5 ? 13 : 12;
        for (const [px, py] of path) { if (get(px, py) !== T_G) set(px, py, T_G); barrier(px, py, seg); }
        for (let a = ya + 1; a < yb; a++) skip.add(a);
        made++;
      }
      let arrowCnt = rnd(8);
      for (let a = 1; a < amax - 1; a++) if (!skip.has(a)) {
        const [x, y] = P(a, c0);
        if (nearSpot(x, y)) continue;                                     // 出生點、撤離點旁邊不放（不然會把它們關起來）
        const pillar = [1, 2].some(k => gaps.has(a - k) || gaps.has(a + k));   // 缺口旁邊 2 格：護欄門柱
        barrier(x, y, pillar ? FURN.JERSEY : 0);
        if (get(x, y) !== T_FURN) continue;
        // 第 173 項：線本身會「指路」——紅白警示帶越靠近缺口越密；每隔約 8 格一個噴漆箭頭，指向最近的缺口（約 2 成褪色、被塗掉）
        const near = gapCenters.reduce((m, c) => Math.abs(c - a) < Math.abs(m - a) ? c : m, Infinity), d = Math.abs(near - a);
        tapeLv[y * W + x] = d <= 5 ? 3 : d <= 11 ? 2 : d <= 20 ? 1 : 0;
        if (++arrowCnt >= 8 && d > 3 && isFinite(near)) { arrowCnt = 0; if (Math.random() < .8) arrowDir[y * W + x] = V ? (near < a ? 1 : 2) : (near < a ? 3 : 4); }   // 1 上、2 下、3 左、4 右
      }
    };
    // ---- 車禍現場：幾個路口有 3～5 台車撞在一起（不會完全堵死，可以當掩體） ----
    for (let k = 0; k < 4; k++) {
      const cx = LX(rnd(COLS - 1)) + 12, cy = LY(rnd(ROWS - 1)) + 10;
      for (let n = 0, tries = 0; n < ri(3, 5) && tries < 20; tries++) {
        const x = cx + ri(-3, 2), y = cy + ri(-2, 2);
        if (get(x, y) === T_G && get(x + 1, y) === T_G && zone[y * W + x] === 0) { putCar(x, y); n++; }
      }
    }
    return makeLine && ((...a) => { extracts = G.extracts; sTile = G.sTile; return makeLine(...a); });
};
