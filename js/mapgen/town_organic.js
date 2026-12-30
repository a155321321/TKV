'use strict';
// ===== 地圖產生：新的小鎮生成（主幹道、大型建築、支線、民房）（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ======================================================================
  // 第 182 項：新的小鎮生成（第一批）
  //   ① 主幹道：2～3 條貫穿地圖的路（3 格寬，直線＋45 度斜線），兩旁一格人行道
  //   ② 大型建築：超市、辦公室 ×2、警察局、倉庫、公園、加油站、停車場、工地——隨機找位置，彼此保持距離；正門前面先鋪一段路
  //   ③ 支線：從每一棟的「正門前的路」找路接到已經接好的路網（2 格寬；沿用已經有的路比較省、轉彎有代價、不能穿過建築）
  //   ④ 環：挑幾對「直線很近、沿路要繞很遠」的路接起來
  //   ⑤ 民房：一群一群放在路旁，不一定貼著路；從門口拉一條泥土小路接到最近的路
  //   ⑥ 菜園（地圖外圍、四周沒有路）、空地（倒塌的房子、營地、荒地）、樹林
  //   ⑦ 路燈沿著路放；路上的廢棄車只停在 3 格寬的橫向路上
  // ======================================================================
MG.organicTown = function (G, ) {
  const { W, H, zone, furn, lamps, get, set, setZ, containers, buildings, doors, putCar, roadLines, noLamp, building, addContainer, riotSpots, placeRiot, furnishHouse, makeConstruction, makeGarden, makeGasStation, makeLot, makeMarket, makeOffice, makePark, makeParkingLot, makePolice, makeWarehouse, parkGates } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const occ = new Uint8Array(W * H);                       // 1：大型區域、2：民房、3：菜園／空地、4：正門前的路（可以接路）、5：小鎮形狀外面（森林，第 220 項）
    const { land } = G;
    for (let i = 0; i < W * H; i++) if (!land[i]) occ[i] = 5;  // 第 220 項：形狀外面什麼都不放；只有主幹道可以穿過去（森林裡的路，通到地圖邊的檢查站）
    const inMap = (x, y, m = 2) => x >= m && y >= m && x < W - m && y < H - m;
    const spotXY = G.spotCand;
    const nearSpot = (x0, y0, x1, y1, m) => spotXY.some(([sx, sy]) => sx >= x0 - m && sx <= x1 + m && sy >= y0 - m && sy <= y1 + m);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) setZ(x, y, 2);
    const isRoad = (x, y) => x >= 0 && y >= 0 && x < W && y < H && zone[y * W + x] === 0 && get(x, y) !== T_WALL;
    const paintRoad = (x, y) => {
      if (!inMap(x, y, 1)) return; const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3) return;
      const v = get(x, y); if (v === T_G || v === T_TREE || v === T_BUSH) { set(x, y, T_G); setZ(x, y, 0); }
    };
    const brush = (x, y, w) => { const o = w === 3 ? -1 : 0; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) paintRoad(x + o + i, y + o + j); };
    // 兩點之間的「直線＋45 度」路線：先直走一半、再斜走、最後直走剩下的（不會一開始就斜一大段）
    const octLine = (x0, y0, x1, y1) => {
      const pts = [[x0, y0]]; let x = x0, y = y0; const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0), sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
      const diag = Math.min(ax, ay), str = Math.max(ax, ay) - diag, pre = str >> 1, horiz = ax > ay;
      for (let k = 0; k < pre; k++) { if (horiz) x += sx; else y += sy; pts.push([x, y]); }
      for (let k = 0; k < diag; k++) { x += sx; y += sy; pts.push([x, y]); }
      while (x !== x1 || y !== y1) { if (horiz) x += sx; else y += sy; pts.push([x, y]); }
      return pts;
    };
    // ① 主幹道
    const trunkBases = { h: [], v: [] };
    const mkTrunk = horiz => {
      const L = horiz ? W : H, other = horiz ? H : W, used = trunkBases[horiz ? 'h' : 'v'];
      let base = 0; for (let k = 0; k < 60; k++) { base = ri(24, other - 25); if (used.every(b => Math.abs(b - base) > 34) && (horiz || Math.abs(base - (W >> 1)) > 14)) break; }   // 直的不要經過上下兩邊中間的出生點候選位置
      used.push(base);
      const n = ri(2, 3), pts = [];
      for (let k = 0; k <= n + 1; k++) {
        const a = k === 0 ? 1 : k === n + 1 ? L - 2 : Math.round(k / (n + 1) * (L - 3)) + ri(-6, 6);
        const c = clamp(base + (k === 0 || k === n + 1 ? ri(-5, 5) : ri(-11, 11)), 8, other - 9);
        pts.push(horiz ? [a, c] : [c, a]);
      }
      const line = [];
      for (let k = 1; k < pts.length; k++) for (const [x, y] of octLine(...pts[k - 1], ...pts[k])) { brush(x, y, 3); const q = [(x + .5) * TILE, (y + .5) * TILE], l = line[line.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) line.push(q); }
      roadLines.push({ pts: line, w: 3 });                    // 第二批：記下中心線（畫黃線、斑馬線、輪胎痕用）
    };
    mkTrunk(true); mkTrunk(false); if (Math.random() < .6) mkTrunk(Math.random() < .5);
    const sidewalk = () => {                                  // 主幹道兩旁一格人行道
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (zone[y * W + x] !== 2 || (occ[y * W + x] && occ[y * W + x] !== 5) || get(x, y) !== T_G) continue;   // 第 233 項：小鎮外面（occ 5）也鋪：穿過森林的馬路兩旁照樣有人行道
        let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isRoad(x + dx, y + dy)) n++;
        if (n) setZ(x, y, 1);
      }
    };
    sidewalk();
    const net = new Uint8Array(W * H);                       // 已經接上路網的路
    for (let i = 0; i < W * H; i++) if (zone[i] === 0) net[i] = 1;
    // ② 大型建築（第 183 項：不只正面有路——正面一定有，另外 0～2 面也有；相鄰兩面的路在轉角接起來，變成 L 形或ㄇ字形）
    const fronts = [], strips = [];
    const side2 = () => Math.random() < .5 ? 'e' : 'w';
    const area = (k, w, h, sides = ['s'], pad = 0) => ({ k, w, h, sides, pad });
    const whSide = ['s', 'w', 'e'][rnd(3)];
    const list = [area('park', 27, 23, ['s', ['n', 'e', 'w'][rnd(3)]]),
      area('warehouse', Math.random() < .45 ? 42 : 27, 23, [...new Set([whSide, 's'])]),   // 倉庫：大門那一面＋南邊的裝卸區
      Math.random() < .5 ? area('police', 27, 23, ['s', side2()]) : area('police', 42, 10, ['s', side2()]), area('market', 27, 10, ['s', side2()], 1),
      area('office', 27, 10, ['s', side2()], 1), area('office', 27, 10, ['s', side2()], 1), area('gas', 12, 10, ['s', side2()]),
      area('lot', 12, 10, Math.random() < .3 ? ['s', side2()] : ['s']), area('constr', 12, 10, Math.random() < .3 ? ['s', side2()] : ['s'])];
    const blockInit = (lx, ly) => { for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) setZ(lx + x, ly + y, (x === 0 || y === 0 || x === 11 || y === 9) ? 1 : 2); };
    // 某一面的路（2 格寬），兩頭多出 2 格 → 相鄰兩面的路在轉角接得起來
    const stripOf = (F, s) => s === 's' ? [F[0] - 2, F[3] + 1, F[2] + 2, F[3] + 2] : s === 'n' ? [F[0] - 2, F[1] - 2, F[2] + 2, F[1] - 1]
                            : s === 'w' ? [F[0] - 2, F[1] - 2, F[0] - 1, F[3] + 2] : [F[2] + 1, F[1] - 2, F[2] + 2, F[3] + 2];
    for (const a0 of list) {
      // 放不下時：先把間距縮小（4 → 2 格），再換小一點的尺寸（大倉庫 42 → 27 寬；警察局換另一種形狀），最後只留正面那條路
      const variants = [[a0, 4], [a0, 2]];
      if (a0.k === 'warehouse' && a0.w > 27) variants.push([{ ...a0, w: 27 }, 2]);
      if (a0.k === 'police') variants.push([a0.w === 27 ? area('police', 42, 10, a0.sides) : area('police', 27, 23, a0.sides), 2]);
      variants.push([{ ...variants[variants.length - 1][0], sides: [a0.sides[0]] }, 2]);
      variants.push([variants[variants.length - 1][0], 1]);   // 第 182 項第四批：還是放不下 → 間距縮成 1 格（辦公室偶爾只蓋得出 1 棟）
      let done = false;
      for (const [a, SP] of variants) { if (done) break;
      for (let tries = 0; tries < (SP === 1 ? 3000 : 500); tries++) {   // 最後一種多試幾次
        const x0 = ri(4, W - 5 - a.w), y0 = ri(4, H - 5 - a.h), p = a.pad;
        const F = [x0 - p, y0 - p, x0 + a.w - 1 + p, y0 + a.h - 1 + p];   // 佔地（含人行道）
        const Rs = a.sides.map(s => stripOf(F, s));
        if (Rs.some(R => !inMap(R[0], R[1], 2) || !inMap(R[2], R[3], 2))) continue;
        if (nearSpot(F[0], F[1], F[2], F[3], 9)) continue;
        let ok = true;
        for (let y = F[1] - SP; y <= F[3] + SP && ok; y++) for (let x = F[0] - SP; x <= F[2] + SP && ok; x++) {
          if (!inMap(x, y, 0)) continue;
          const inF = x >= F[0] && x <= F[2] && y >= F[1] && y <= F[3];
          if (occ[y * W + x] === 1 || occ[y * W + x] === 5) ok = false;           // 和別的大型建築保持距離（中間可以是兩邊共用的路）；第 220 項：周圍也要在小鎮形狀裡
          else if (inF && (zone[y * W + x] === 0 || zone[y * W + x] === 1 || occ[y * W + x])) ok = false;   // 不壓到路、人行道、別棟的路
        }
        for (const R of Rs) for (let y = R[1]; y <= R[3] && ok; y++) for (let x = R[0]; x <= R[2] && ok; x++) { const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3 || o === 5) ok = false; }   // 路可以和別棟的路重疊（共用的街道）
        if (!ok) continue;
        for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++) { occ[y * W + x] = 1; set(x, y, T_G); }
        a.sides.forEach((s, k) => {
          const R = Rs[k];
          for (let y = R[1]; y <= R[3]; y++) for (let x = R[0]; x <= R[2]; x++) { occ[y * W + x] = 4; paintRoad(x, y); }
          const hz = s === 's' || s === 'n';
          strips.push({ R, hz }); fronts.push(R);
          roadLines.push({ pts: hz ? [[R[0] * TILE, (R[1] + 1) * TILE], [(R[2] + 1) * TILE, (R[1] + 1) * TILE]] : [[(R[0] + 1) * TILE, R[1] * TILE], [(R[0] + 1) * TILE, (R[3] + 1) * TILE]], w: 2 });
        });
        if (p) for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++) if (x === F[0] || x === F[2] || y === F[1] || y === F[3]) setZ(x, y, 1);   // 人行道
        if (a.k === 'park') {
          makePark(x0, y0, a.w, a.h);
          // 第 183 項：公園外圈不要石板，直接是草地（和外面的草皮自然地接起來）
          for (let y = y0; y < y0 + a.h; y++) for (let x = x0; x < x0 + a.w; x++) if ((x === x0 || y === y0 || x === x0 + a.w - 1 || y === y0 + a.h - 1) && zone[y * W + x] === 1) setZ(x, y, 3);
          parkGates(x0, y0, a.w, a.h, a.sides);                // 第 185 項：有路的那幾面各一個公園入口
        }
        else if (a.k === 'warehouse') makeWarehouse(x0, y0, a.w, a.h, [a.sides[0]]);
        else if (a.k === 'police') makePolice(x0, y0, a.w, a.h);
        else if (a.k === 'market') makeMarket(x0, y0, a.w, a.h);
        else if (a.k === 'office') makeOffice(x0, y0);
        else { blockInit(x0, y0); if (a.k === 'gas') makeGasStation(x0, y0); else if (a.k === 'lot') makeParkingLot(x0, y0); else makeConstruction(x0, y0); }
        done = true;
        break;
      }
      }
    }
    // ③ 支線：找路（Dijkstra；路的格子便宜、轉彎有代價、不穿過建築）
    const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const pass = (x, y) => { if (!inMap(x, y, 2)) return false; const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3 || o === 5) return false; const v = get(x, y); return v === T_G || v === T_TREE || v === T_BUSH; };
    // 第 239 項：ortho＝拉馬路用（支線、環、接死路）→ 離現有的馬路 2 格內不斜走：接上舊路的地方轉成直角（T 字、十字路口），不會斜切出三角形；空地中間照樣可以斜走
    const findPath = (sx, sy, goal, maxCost = 400, ortho = false) => {
      let near = null;
      if (ortho) { near = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (zone[y * W + x] === 0) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const nx = x + a, ny = y + b; if (nx >= 0 && ny >= 0 && nx < W && ny < H) near[ny * W + nx] = 1; } }
      const N = W * H, cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), dir = new Int8Array(N).fill(-1);   // 要用 64 位元：32 位元存進去會被捨入，回頭比較時會誤以為有更短的路而跳過（找路失敗）
      const heap = [], push = (c, i) => { heap.push([c, i]); let k = heap.length - 1; while (k > 0) { const q = (k - 1) >> 1; if (heap[q][0] <= heap[k][0]) break; [heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const s = sy * W + sx; cost[s] = 0; push(0, s);
      while (heap.length) {
        const [c, i] = pop(); if (c > cost[i]) continue; if (c > maxCost) break;
        const x = i % W, y = i / W | 0;
        if (i !== s && goal(x, y)) { const out = []; for (let j = i; j !== -1; j = prev[j]) out.push([j % W, j / W | 0]); return out.reverse(); }
        for (let d = 0; d < 8; d++) {
          const nx = x + D8[d][0], ny = y + D8[d][1]; if (!pass(nx, ny)) continue;
          if (d >= 4 && (!pass(x + D8[d][0], y) || !pass(x, y + D8[d][1]))) continue;   // 斜走不能切過擋路的角
          const j = ny * W + nx;
          if (d >= 4 && near && (near[i] || near[j])) continue;   // 第 239 項：靠近馬路不斜走
          let nearB = 0; for (const [ax, ay] of D8) { const o = occ[(ny + ay) * W + nx + ax]; if (o === 1 || o === 2) nearB = 1; }
          const nc = c + (zone[j] === 0 ? .3 : 1) * (d >= 4 ? 1.414 : 1) + (dir[i] >= 0 && dir[i] !== d ? .9 : 0) + nearB * .6;
          if (nc < cost[j]) { cost[j] = nc; prev[j] = i; dir[j] = d; push(nc, j); }
        }
      }
      return null;
    };
    // 第 239 項：路線上本來就是馬路的格子不再刷（刷子往右下刷 2×2，沿著舊路的邊走時會多刷出路外一格，留下凹槽）——只刷新開的那一段
    // 第 246 項：斜著走的那一步，旁邊兩格也刷（斜路原本只有約 1.4 格寬，看起來比直路細）→ 斜路和直路一樣寬
    const paintPath = (path, w) => {
      const old = path.map(([x, y]) => isRoad(x, y));
      path.forEach(([x, y], k) => {
        if (old[k]) return;
        brush(x, y, w);
        if (k) { const [px, py] = path[k - 1]; if (px !== x && py !== y) { brush(x, py, w); brush(px, y, w); } }
      });
    };
    const markNet = () => {                                   // 從主幹道開始，沿著路找出「接得上」的所有路
      net.fill(0); const q = [];
      for (let i = 0; i < W * H; i++) if (zone[i] === 0 && trunkSeed[i]) { net[i] = 1; q.push(i); }
      while (q.length) { const i = q.pop(), x = i % W, y = i / W | 0; for (const [dx, dy] of D8) { const j = (y + dy) * W + x + dx; if (j < 0 || j >= W * H || net[j] || zone[j] !== 0 || get(x + dx, y + dy) === T_WALL) continue; net[j] = 1; q.push(j); } }
    };
    const trunkSeed = net.slice();
    // 近的先接（離路網越近越先拉，後面的可以接到前面拉好的支線）
    fronts.sort((A, B) => 0);
    for (const R of fronts) {
      markNet();
      const mx = (R[0] + R[2]) >> 1, my = (R[1] + R[3]) >> 1;
      if (net[my * W + mx]) continue;                         // 正門前的路剛好已經接上了
      const inR = (x, y) => x >= R[0] && x <= R[2] && y >= R[1] && y <= R[3];
      const path = findPath(mx, my, (x, y) => net[y * W + x] && !inR(x, y), 600, true);
      if (path) { paintPath(path, 2); roadLines.push({ pts: path.map(([x, y]) => [(x + 1) * TILE, (y + 1) * TILE]), w: 2 }); }
    }
    markNet();
    // 第 183 項：建築旁邊的路，兩頭往前延伸 8 格內如果碰到別條路，就直接接過去（變成連續的街道）
    for (const { R, hz } of strips) for (const dir of [-1, 1]) {
      const inR = (x, y) => x >= R[0] && x <= R[2] && y >= R[1] && y <= R[3];
      const cells = k => hz ? [[dir < 0 ? R[0] - k : R[2] + k, R[1]], [dir < 0 ? R[0] - k : R[2] + k, R[3]]] : [[R[0], dir < 0 ? R[1] - k : R[3] + k], [R[2], dir < 0 ? R[1] - k : R[3] + k]];
      for (let k = 1; k <= 8; k++) {
        const cs = cells(k);
        if (cs.some(([x, y]) => isRoad(x, y) && !inR(x, y))) {                  // 碰到別條路：把中間這幾格鋪起來
          for (let j = 1; j < k; j++) for (const [x, y] of cells(j)) paintRoad(x, y);
          if (k > 1) { const [a, b] = [cells(1)[0], cells(k - 1)[0]]; roadLines.push({ pts: hz ? [[a[0] * TILE + 8, (R[1] + 1) * TILE], [b[0] * TILE + 8, (R[1] + 1) * TILE]] : [[(R[0] + 1) * TILE, a[1] * TILE + 8], [(R[0] + 1) * TILE, b[1] * TILE + 8]], w: 2 }); }
          break;
        }
        if (cs.some(([x, y]) => !pass(x, y))) break;                            // 擋住了（建築、牆）：不延伸
      }
    }
    markNet();
    // ④ 環：挑幾對「直線距離 14～34 格、但沿路走超過 2.5 倍遠」的路接起來
    const roadDist = (s) => { const dist = new Int32Array(W * H).fill(-1), q = [s]; dist[s] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = i / W | 0; for (const [dx, dy] of D8.slice(0, 4)) { const j = (y + dy) * W + x + dx; if (dist[j] < 0 && zone[j] === 0 && get(x + dx, y + dy) !== T_WALL) { dist[j] = dist[i] + 1; q.push(j); } } } return dist; };
    const roadTiles = []; for (let i = 0; i < W * H; i++) if (zone[i] === 0 && inMap(i % W, i / W | 0, 4)) roadTiles.push(i);
    for (let made = 0, tries = 0; made < ri(2, 4) && tries < 40; tries++) {
      const a = roadTiles[rnd(roadTiles.length)], dist = roadDist(a), ax = a % W, ay = a / W | 0;
      let best = null;
      for (let k = 0; k < 300; k++) {
        const b = roadTiles[rnd(roadTiles.length)], bx = b % W, by = b / W | 0, e = Math.hypot(bx - ax, by - ay);
        if (e < 14 || e > 34) continue;
        if (dist[b] < 0 || dist[b] > 2.5 * e) { if (!best || e < best.e) best = { b, e }; }
      }
      if (!best) continue;
      const path = findPath(ax, ay, (x, y) => y * W + x === best.b, 80, true);
      if (path && path.length < best.e * 1.6) { paintPath(path, 2); roadLines.push({ pts: path.map(([x, y]) => [(x + 1) * TILE, (y + 1) * TILE]), w: 2 }); made++; }
    }
    // ④-b 第 201 項：建築旁邊的路走到底是「死路」，而且附近（14 格內）有別條路 → 拉一條路接過去（城市裡不會有斷在半路的馬路）
    //   「別條路」＝沿著路走過去很遠（超過直線距離的 1.8 倍、至少 10 格）或根本走不到的路；接回自己這條路的不算
    //   新的路不能比直線距離繞太多（1.6 倍＋4 格內），也不能穿過建築
    const END_R = 14;
    MG.lastEndLinks = [];                                     // 測試用：記下這次接了哪幾條
    for (const { R, hz } of strips) for (const dir of [-1, 1]) {
      const ends = hz ? [[dir < 0 ? R[0] : R[2], R[1]], [dir < 0 ? R[0] : R[2], R[3]]] : [[R[0], dir < 0 ? R[1] : R[3]], [R[2], dir < 0 ? R[1] : R[3]]];
      if (!ends.every(([x, y]) => isRoad(x, y))) continue;
      if (ends.some(([x, y]) => hz ? isRoad(x + dir, y) : isRoad(x, y + dir))) continue;   // 末端外面已經是路（不是死路）
      const [sx, sy] = ends[0], dist = roadDist(sy * W + sx);
      const far = (x, y) => { const d = dist[y * W + x], e = Math.hypot(x - sx, y - sy); return e <= END_R && (d < 0 || d > Math.max(10, e * 1.8)); };
      const path = findPath(sx, sy, (x, y) => isRoad(x, y) && far(x, y), 40, true);
      if (!path) continue;
      const [ex, ey] = path[path.length - 1];
      if (path.length > Math.hypot(ex - sx, ey - sy) * 1.6 + 4) continue;
      paintPath(path, 2); roadLines.push({ pts: path.map(([x, y]) => [(x + 1) * TILE, (y + 1) * TILE]), w: 2 });
      MG.lastEndLinks.push(path);
    }
    // ⑤ 民房：一群一群放在路旁（4～7 棟一群），不一定貼著路
    const houses = [];
    const houseOK = (hx, hy, bw, bh) => {
      if (!inMap(hx - 2, hy - 2, 3) || !inMap(hx + bw + 1, hy + bh + 1, 3) || nearSpot(hx, hy, hx + bw - 1, hy + bh - 1, 8)) return false;
      for (let y = hy - 2; y < hy + bh + 2; y++) for (let x = hx - 2; x < hx + bw + 2; x++) {
        const inB = x >= hx && x < hx + bw && y >= hy && y < hy + bh;
        if (occ[y * W + x] && occ[y * W + x] !== 4) return false;
        if (zone[y * W + x] === 0 && (inB || (x >= hx - 1 && x <= hx + bw && y >= hy - 1 && y <= hy + bh))) return false;   // 不壓到路，也不緊貼著路的邊（留一格）
        if (inB && get(x, y) !== T_G) return false;
      }
      return true;
    };
    const want = ri(16, 21);
    const townRoads = roadTiles.filter(i => land[i]);         // 第 220 項：只從小鎮裡面的路旁開始找（森林裡的路旁蓋不了）
    for (let cl = 0; cl < 20 && houses.length < want; cl++) {
      const seed = townRoads[rnd(townRoads.length)], sx = seed % W, sy = seed / W | 0;
      for (let n = ri(4, 7), tries = 0; n > 0 && tries < 60 && houses.length < want; tries++) {
        const bw = ri(6, 9), bh = ri(5, 7), hx = sx + ri(-16, 16), hy = sy + ri(-14, 14);
        if (!houseOK(hx, hy, bw, bh)) continue;
        building(hx, hy, bw, bh, 'house'); furnishHouse(hx, hy, bw, bh);
        for (let y = hy; y < hy + bh; y++) for (let x = hx; x < hx + bw; x++) occ[y * W + x] = 2;
        houses.push(buildings[buildings.length - 1]); n--;
      }
    }
    // 民房的泥土小路：從一個門口往外，找路接到最近的路（只把草地改成泥土，不改馬路）
    const housePath = new Set();                              // 第 204 項：小路經過的格子（含接到馬路前的人行道）→ 路燈不放在這裡
    for (const b of houses) {
      const ds = [...doors].map(s => s.split(',').map(Number)).filter(([x, y]) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h && (x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1));
      if (!ds.length) continue;
      const [dx0, dy0] = ds[0], ox = dx0 === b.x ? -1 : dx0 === b.x + b.w - 1 ? 1 : 0, oy = dy0 === b.y ? -1 : dy0 === b.y + b.h - 1 ? 1 : 0;
      const sx = dx0 + ox, sy = dy0 + oy; if (!pass(sx, sy)) continue;
      const path = findPath(sx, sy, (x, y) => zone[y * W + x] === 0, 40);
      if (path) for (const [x, y] of path) if (zone[y * W + x] === 2 || zone[y * W + x] === 1 && !isRoad(x, y)) { housePath.add(y * W + x); if (zone[y * W + x] === 2) setZ(x, y, 7); }
    }
    // ⑥ 菜園（只有 1 個，地圖外圍、四周 4 格內沒有路）
    // 第 182 項第四批：原本約一半的地圖放不下（外圍常常有路）→ 放不下時改小一點、可以離邊緣遠幾格、和路只要隔 2 格
    for (let tries = 0; tries < 1200; tries++) {
      const relax = tries >= 200, horiz = Math.random() < .5, w = horiz ? (relax ? 22 : 27) : 12, h = horiz ? 10 : (relax ? 19 : 23), e = relax ? ri(3, 8) : 3, RD = relax ? 2 : 4;
      const any = tries >= 500;                               // 第 220 項：小鎮形狀不是正方形，地圖外圍常常是森林 → 放不下時改成小鎮裡任何地方
      const x0 = any || horiz ? ri(4, W - 5 - w) : (Math.random() < .5 ? e : W - e - w), y0 = any || !horiz ? ri(4, H - 5 - h) : (Math.random() < .5 ? e : H - e - h);
      if (nearSpot(x0, y0, x0 + w - 1, y0 + h - 1, 7)) continue;
      let ok = true;
      for (let y = y0 - RD; y < y0 + h + RD && ok; y++) for (let x = x0 - RD; x < x0 + w + RD && ok; x++) { if (!inMap(x, y, 0)) continue; if (occ[y * W + x] || zone[y * W + x] === 0 || (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h && get(x, y) !== T_G)) ok = false; }
      if (!ok) continue;
      makeGarden(x0, y0, w, h, () => true);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) occ[y * W + x] = 3;
      break;
    }
    // 空地：倒塌的房子、臨時營地、荒地（12×10 的空間，6～9 個）
    for (let n = ri(10, 13), tries = 0; n > 0 && tries < 500; tries++) {   // 第 182 項第四批：6～9 → 10～13 塊（空草地太多、箱子比舊地圖少 3 成）
      const x0 = ri(3, W - 15), y0 = ri(3, H - 13);
      if (nearSpot(x0, y0, x0 + 11, y0 + 9, 6)) continue;
      let ok = true; for (let y = y0 - 1; y < y0 + 11 && ok; y++) for (let x = x0 - 1; x < x0 + 13 && ok; x++) if (occ[y * W + x] || zone[y * W + x] !== 2 || get(x, y) !== T_G) ok = false;
      if (!ok) continue;
      makeLot(x0, y0); for (let y = y0; y < y0 + 10; y++) for (let x = x0; x < x0 + 12; x++) occ[y * W + x] = 3; n--;
    }
    // 樹林：一叢一叢（離路、建築、出生點遠一點）
    for (let k = 0; k < 65; k++) {                            // 第 182 項第四批：40 → 65 叢
      const cx = ri(4, W - 5), cy = ri(4, H - 5); if (nearSpot(cx, cy, cx, cy, 6)) continue;
      for (let n = ri(2, 5); n > 0; n--) {
        const x = cx + ri(-2, 2), y = cy + ri(-2, 2);
        let ok = get(x, y) === T_G && zone[y * W + x] === 2 && !occ[y * W + x];
        for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2 && ok; dx++) { const o = occ[(y + dy) * W + x + dx]; if (isRoad(x + dx, y + dy) || o === 1 || o === 2) ok = false; }
        if (ok) set(x, y, T_TREE);
      }
    }
    // 第 182 項第四批：戶外的木箱（舊的方格地圖有很多放在「被拿掉的路段」上，新地圖沒有 → 箱子少了約 3 成）
    //   民房的後院：每棟 55% 放一個（屋外 1～3 格的草地／泥土）；其他散落在建築附近（8 格內）的空地上，不放在空曠田野的正中間
    const outdoor = (x, y) => get(x, y) === T_G && [2, 7].includes(zone[y * W + x]) && !furn[y * W + x] && !doors.has(x + ',' + y) && !containers.some(c => Math.abs(c.tx - x) + Math.abs(c.ty - y) < 3) && !nearSpot(x, y, x, y, 5);
    for (const b of houses) {
      if (Math.random() > .55) continue;
      for (let k = 0; k < 30; k++) {
        const s = rnd(4), d = ri(1, 3), x = s === 0 ? b.x - d : s === 1 ? b.x + b.w - 1 + d : b.x + rnd(b.w), y = s === 2 ? b.y - d : s === 3 ? b.y + b.h - 1 + d : b.y + rnd(b.h);
        if ((s < 2 ? y >= b.y && y < b.y + b.h : true) && outdoor(x, y)) { addContainer(Math.random() < .8 ? 'crate' : 'cabinet', x, y); break; }
      }
    }
    for (let n = ri(16, 20), k = 0; n > 0 && k < 2000; k++) {
      const x = ri(3, W - 4), y = ri(3, H - 4);
      if (!outdoor(x, y) || !buildings.some(b => x >= b.x - 8 && x < b.x + b.w + 8 && y >= b.y - 8 && y < b.y + b.h + 8)) continue;
      addContainer('crate', x, y); n--;
    }
    // ⑥-b 第 235 項：兩條馬路並排、中間只隔 1～2 格（人行道或草地）→ 中間也鋪成馬路，變成一條寬的大馬路（3～4 線道），不留細細的分隔島
    //   只看直的、橫的並排（兩邊都要是 2 格以上的路）；要連續 4 格以上才算（路口、轉角那種一兩格的縫不動）
    //   記下中間那幾格（G.medians）：畫標線時這裡畫雙黃線，兩旁原本的黃色中線改成白色車道線
    {
      const boxAt = new Set(containers.map(c => c.tx + ',' + c.ty));
      const gapOK = (x, y) => { if (!inMap(x, y, 1)) return false; const i = y * W + x, o = occ[i]; return !isRoad(x, y) && get(x, y) === T_G && !furn[i] && (zone[i] === 1 || zone[i] === 2) && o !== 1 && o !== 2 && o !== 3 && !doors.has(x + ',' + y) && !boxAt.has(x + ',' + y); };
      const wide2 = (x, y, dx, dy) => isRoad(x, y) && isRoad(x + dx, y + dy);   // 這一邊是 2 格以上的路
      const mark = new Uint8Array(W * H);                     // 1：左右兩邊是路（分隔島是直的）、2：上下兩邊是路（分隔島是橫的）
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
        if (!gapOK(x, y)) continue;
        const i = y * W + x;
        if ((wide2(x - 1, y, -1, 0) && (wide2(x + 1, y, 1, 0) || (gapOK(x + 1, y) && wide2(x + 2, y, 1, 0)))) || (wide2(x + 1, y, 1, 0) && gapOK(x - 1, y) && wide2(x - 2, y, -1, 0))) mark[i] = 1;
        else if ((wide2(x, y - 1, 0, -1) && (wide2(x, y + 1, 0, 1) || (gapOK(x, y + 1) && wide2(x, y + 2, 0, 1)))) || (wide2(x, y + 1, 0, 1) && gapOK(x, y - 1) && wide2(x, y - 2, 0, -1))) mark[i] = 2;
      }
      const medians = G.medians = [];
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
        const m = mark[y * W + x]; if (!m) continue;
        const [dx, dy] = m === 1 ? [0, 1] : [1, 0];            // 分隔島延伸的方向
        let n = 1; for (let k = 1; k < 4 && mark[(y + dy * k) * W + x + dx * k] === m; k++) n++; for (let k = 1; k < 4 && mark[(y - dy * k) * W + x - dx * k] === m; k++) n++;
        if (n >= 4) medians.push([x, y, m]);
      }
      for (const [x, y] of medians) { set(x, y, T_G); setZ(x, y, 0); }
    }
    sidewalk();                                               // 支線、環接好之後，再補一次路旁的人行道（只補在草地上）
    // ⑥-c 第 237 項：馬路邊的人行道修邊（斜的路接到直的路，轉角會留下不自然的碎角）
    //   ① 路口轉角被削成 1～3 階的斜階梯（兩邊都是直的路邊）→ 補成直角的人行道轉角
    //   ② 被馬路整個包住、不超過 9 格的小塊人行道（路中間的石板）→ 鋪成馬路
    //   ③ 三面都是馬路、往路中間凸出去的人行道 → 鋪成馬路（修掉一格可能露出新的，重複到沒有為止）
    //   要在放路燈之前做：路燈就不會站在路口的凸角上
    {
      const boxAt = new Set(containers.map(c => c.tx + ',' + c.ty));
      const free = (x, y) => { if (!inMap(x, y, 1)) return false; const i = y * W + x, o = occ[i]; return get(x, y) === T_G && !furn[i] && o !== 1 && o !== 2 && o !== 3 && !doors.has(x + ',' + y) && !boxAt.has(x + ',' + y); };
      const soft = (x, y) => free(x, y) && (zone[y * W + x] === 1 || zone[y * W + x] === 2);   // 可以鋪成馬路的：人行道、草地（泥土小路、公園外圈不動）
      const notRoad = (x, y) => inMap(x, y, 1) && !isRoad(x, y);
      // 第 260 項：石板、凸角上放著戶外的木箱時也要能鋪成馬路（以前看到箱子就整格不動，路中間會留下一塊石板）→ 先把箱子搬到最近的路邊空格（9 格內），附近都沒有空地時，箱子留在原地、只把地面鋪成馬路
      const boxHere = (x, y) => boxAt.has(x + ',' + y) && get(x, y) === T_G && !furn[y * W + x] && ![1, 2, 3].includes(occ[y * W + x]) && !doors.has(x + ',' + y) && (zone[y * W + x] === 1 || zone[y * W + x] === 2);
      const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const moveBox = (x, y) => {
        let best = null;
        for (let b = -9; b <= 9; b++) for (let a = -9; a <= 9; a++) {
          const X = x + a, Y = y + b, d = Math.abs(a) + Math.abs(b); if (best && d >= best[2]) continue;
          if (soft(X, Y) && D4.filter(([p, q]) => isRoad(X + p, Y + q)).length < 2 && D4.some(([p, q]) => soft(X + p, Y + q))) best = [X, Y, d];   // 不放在凸角上
        }
        if (!best) return;
        for (const c of containers) if (c.tx === x && c.ty === y) { c.tx = best[0]; c.ty = best[1]; c.x = c.tx * TILE + 8; c.y = c.ty * TILE + 9; }
        boxAt.delete(x + ',' + y); boxAt.add(best[0] + ',' + best[1]);
      };
      const pave = (x, y) => { if (boxHere(x, y)) moveBox(x, y); toRoad(x, y); };
      const toRoad = (x, y) => { set(x, y, T_G); setZ(x, y, 0); };
      // 第 240 項：這一格路橫的、直的各有幾格連著（最多數到 3）→ 取比較小的＝這一格的路寬
      const narrowAt = (x, y) => {
        let h = 1, v = 1;
        for (let a = x - 1; h < 3 && isRoad(a, y); a--) h++; for (let a = x + 1; h < 3 && isRoad(a, y); a++) h++;
        for (let b = y - 1; v < 3 && isRoad(x, b); b--) v++; for (let b = y + 1; v < 3 && isRoad(x, b); b++) v++;
        return Math.min(h, v);
      };
      // ③ 三面都是馬路的凸角
      const trimSpurs = () => {
        for (let pass = 0, n = 1; pass < 6 && n; pass++) {
          n = 0;
          for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
            if (isRoad(x, y) || !(soft(x, y) || boxHere(x, y))) continue;
            if (D4.filter(([a, b]) => isRoad(x + a, y + b)).length >= 3) { pave(x, y); n++; }
          }
        }
      };
      for (let round = 0; round < 2; round++) {               // 修掉凸角後可能露出新的斜角（反過來也是）→ 整套做兩輪
        // ① 路口的斜角補成直角：(cx, cy) 是轉角那一格，人行道在 (sx, sy) 那個方向
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let cy = 4; cy < H - 4; cy++) for (let cx = 4; cx < W - 4; cx++) {
          if (!isRoad(cx, cy)) continue;
          let ok = true;
          for (let k = -1; k <= 7 && ok; k++) if (!isRoad(cx + sx * k, cy - sy) || !isRoad(cx - sx, cy + sy * k)) ok = false;   // 兩條路本身在轉角外面就接在一起（補了也不會切斷）
          for (let k = 4; k <= 7 && ok; k++) if (!notRoad(cx + sx * k, cy) || !notRoad(cx, cy + sy * k)) ok = false;           // 兩邊的路邊是直的
          if (!ok) continue;
          const tri = [];
          for (let j = 0; j <= 4 && ok; j++) for (let i = 0; i <= 4 && ok; i++) {
            const x = cx + sx * i, y = cy + sy * j; if (!isRoad(x, y)) continue;
            if (i + j > 3 || !free(x, y)) ok = false; else tri.push([x, y]);   // 只補小三角形；再往裡面還有路＝是一條斜路的路口，不動
          }
          if (!ok) continue;
          // 第 242 項：只補「路口」（3 條以上的路接在一起）；同一條路轉彎（只有 2 條路）的內側斜角是正常的彎道，補成直角反而不自然
          //   數法：以路口中心為圓心、半徑 7 格的方框繞一圈，數有幾段路穿過去
          {
            const ox = cx - sx * 2, oy = cy - sy * 2, ring = [];
            for (let k = -7; k < 7; k++) ring.push([ox + k, oy - 7]); for (let k = -7; k < 7; k++) ring.push([ox + 7, oy + k]);
            for (let k = 7; k > -7; k--) ring.push([ox + k, oy + 7]); for (let k = 7; k > -7; k--) ring.push([ox - 7, oy + k]);
            let arms = 0; for (let k = 0; k < ring.length; k++) if (isRoad(...ring[k]) && !isRoad(...ring[(k + ring.length - 1) % ring.length])) arms++;
            if (arms <= 2) {
              // 轉彎：兩條直的路（2～3 格寬）直角相接、轉角外面沒有別的路 → 整理成標準的 L 形：內側、外側都只削掉轉角那 1 格，前後路寬都一樣
              //   （斜著轉過去的大彎、外面還有路的，維持原樣）
              // 第 243 項：寬的路（3 格）也一樣整理——兩條路離轉角 5～8 格的地方都要是直的、寬度不變（斜著轉過去的大彎量不出固定寬度 → 維持原樣）
              const widthH = k => { let w = 0; while (w < 5 && isRoad(cx + sx * k, cy - sy * (w + 1))) w++; return w; };   // 橫的那條路多寬
              const widthV = k => { let w = 0; while (w < 5 && isRoad(cx - sx * (w + 1), cy + sy * k)) w++; return w; };   // 直的那條路多寬
              const wH = widthH(5), wV = widthV(5);
              if (wH < 2 || wH > 3 || wV < 2 || wV > 3) continue;
              if (![6, 7, 8].every(k => widthH(k) === wH && widthV(k) === wV)) continue;
              // 轉角外側多出來的一大塊柏油（L 形外面的路）→ 改成人行道；有東西擋著、或拿掉會讓附近的路斷開，就不整理
              const extra = [];
              //   範圍：L 形外側，包含兩條路靠近轉角那幾格往外凸出來的部分（離轉角 4 格內）
              for (let j = -4; j <= wH + 5; j++) for (let i = -4; i <= wV + 5; i++) if ((i > wV || j > wH) && isRoad(cx - sx * i, cy - sy * j)) extra.push([cx - sx * i, cy - sy * j]);
              if (extra.length > 24 || !extra.every(([x, y]) => free(x, y))) continue;
              if (extra.length) {
                const parts = () => {                                 // 轉角附近（半徑 9 格）的路分成幾塊
                  const seen2 = new Set(); let n = 0;
                  for (let y = oy - 9; y <= oy + 9; y++) for (let x = ox - 9; x <= ox + 9; x++) {
                    if (!isRoad(x, y) || seen2.has(x + ',' + y)) continue; n++; const st2 = [[x, y]]; seen2.add(x + ',' + y);
                    while (st2.length) { const [px, py] = st2.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = px + a, qy = py + b; if (Math.abs(qx - ox) > 9 || Math.abs(qy - oy) > 9 || !isRoad(qx, qy) || seen2.has(qx + ',' + qy)) continue; seen2.add(qx + ',' + qy); st2.push([qx, qy]); } }
                  }
                  return n;
                };
                const n0 = parts(); for (const [x, y] of extra) setZ(x, y, 1);
                if (parts() > n0) { for (const [x, y] of extra) setZ(x, y, 0); continue; }
              }
              const E = [cx - sx * wV, cy - sy * wH];                                       // 外側最外面那一格（削掉）
              const want = [];
              for (let j = 1; j <= wH; j++) for (let i = -3; i <= wV; i++) want.push([cx - sx * i, cy - sy * j]);   // 橫的路接到轉角
              for (let i = 1; i <= wV; i++) for (let j = 0; j <= 3; j++) want.push([cx - sx * i, cy + sy * j]);     // 直的路接到轉角
              const fill = want.filter(([x, y]) => !(x === E[0] && y === E[1]) && !isRoad(x, y));
              if (!fill.every(([x, y]) => soft(x, y)) || (isRoad(...E) && !free(...E))) { for (const [x, y] of extra) setZ(x, y, 0); continue; }
              for (const [x, y] of tri) if (x !== cx || y !== cy) { set(x, y, T_G); setZ(x, y, 1); }   // 內側也削掉 1 格（轉角那一格留著當路）：內外兩側都斜一格，看起來路寬一樣
              for (const [x, y] of fill) toRoad(x, y);
              if (isRoad(...E)) setZ(E[0], E[1], 1);
              continue;
            }
          }
          // 第 240 項：補完不能讓旁邊的路變窄（例如兩條錯開的路在路口接起來，那一段其實是路的一部分）→ 有任何一格路變成只剩 1 格寬就還原
          const box = []; for (let j = -3; j <= 7; j++) for (let i = -3; i <= 7; i++) { const x = cx + sx * i, y = cy + sy * j; if (isRoad(x, y) && narrowAt(x, y) >= 2) box.push([x, y]); }
          for (const [x, y] of tri) { set(x, y, T_G); setZ(x, y, 1); }
          const bad = box.filter(([x, y]) => isRoad(x, y) && narrowAt(x, y) < 2);
          if (bad.length) {
            // 那一段路其實是往旁邊錯開 1 格（路歪了一格）→ 試著把變窄的那幾格往另一邊補 1 格，讓路變直；補不了（有建築、門口等）就整個還原
            const add = [];
            for (const [x, y] of bad) {
              let h = 1; for (let a = x - 1; isRoad(a, y) && h < 2; a--) h++; for (let a = x + 1; isRoad(a, y) && h < 2; a++) h++;
              const [X, Y] = h < 2 ? [x - sx, y] : [x, y - sy];
              if (!isRoad(X, Y) && !add.some(q => q[0] === X && q[1] === Y)) add.push([X, Y]);
            }
            let fine = add.every(([X, Y]) => soft(X, Y));
            if (fine) { for (const q of add) { q.push(zone[q[1] * W + q[0]]); toRoad(q[0], q[1]); } fine = !box.some(([x, y]) => isRoad(x, y) && narrowAt(x, y) < 2) && add.every(([X, Y]) => narrowAt(X, Y) >= 2); if (!fine) for (const [X, Y, z0] of add) setZ(X, Y, z0); }
            if (!fine) for (const [x, y] of tri) setZ(x, y, 0);
          }
        }
        // ② 路中間的小塊石板
        const seen = new Uint8Array(W * H);
        for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
          const i0 = y * W + x; if (seen[i0] || isRoad(x, y)) continue;
          const comp = [], st = [i0]; seen[i0] = 1; let ok = true;
          while (st.length) {
            const i = st.pop(), px = i % W, py = i / W | 0; comp.push(i);
            if (comp.length > 9 || !(soft(px, py) || boxHere(px, py))) ok = false;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = px + a, ny = py + b, j = ny * W + nx;
              if (!inMap(nx, ny, 1)) { ok = false; continue; }
              if (!isRoad(nx, ny) && !seen[j]) { seen[j] = 1; st.push(j); }
            }
          }
          if (ok) for (const i of comp) pave(i % W, i / W | 0);
        }
        trimSpurs();                                          // ③ 三面都是馬路的凸角
      }
      // ④ 第 240 項：最後檢查路寬——直的一段路只剩 1 格寬（兩旁都不是路），而且接著的路是 2 格以上 → 往寬路多出來的那一邊補 1 格，和前後的路一樣寬
      for (const [ax, ay, nx, ny] of [[1, 0, 0, 1], [0, 1, 1, 0]]) for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
        const one = a => { const X = x + ax * a, Y = y + ay * a; return isRoad(X, Y) && !isRoad(X + nx, Y + ny) && !isRoad(X - nx, Y - ny); };
        if (!one(0) || one(-1)) continue;
        let L = 0; while (L < 40 && one(L)) L++;
        const side = a => { const X = x + ax * a, Y = y + ay * a; if (!isRoad(X, Y)) return 0; return isRoad(X + nx, Y + ny) ? 1 : isRoad(X - nx, Y - ny) ? -1 : 0; };   // 接著的那一格路，多出來的車道在哪一邊
        const s = side(-1) || side(L); if (!s) continue;
        for (const s2 of [s, -s]) {                            // 第 260 項：那一邊有東西擋著（例如工地緊貼著馬路）→ 改補另一邊
          const cells = []; for (let a = 0; a < L; a++) cells.push([x + ax * a + nx * s2, y + ay * a + ny * s2]);
          if (cells.every(([X, Y]) => soft(X, Y) || boxHere(X, Y))) { for (const [X, Y] of cells) pave(X, Y); break; }
        }
      }
      // ⑤ 第 245 項：兩段一樣寬（2～3 格）的直路接在一起時上下錯開 1 格（例如建築門前的路接到支線）→ 接縫只剩中間連著，看起來像突然變窄
      //   → 把接縫上、下各卡住的那 1 格人行道鋪成馬路（接縫那裡變寬一點，不會再看起來縮窄）；那一格有建築、門口、箱子等就不動
      for (const [ax, ay, nx, ny] of [[1, 0, 0, 1], [0, 1, 1, 0]]) for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
        const at = (a, p) => [x + ax * a + nx * p, y + ay * a + ny * p];   // a：沿著路往前幾格；p：往路的側邊幾格
        const r = (a, p) => isRoad(...at(a, p));
        const band = (a, p0, L) => { if (r(a, p0 - 1) || r(a, p0 + L)) return false; for (let p = p0; p < p0 + L; p++) if (!r(a, p)) return false; return true; };   // 這一排剛好是 p0 開始、L 格寬的路
        if (!r(0, 0) || r(0, -1)) continue;
        let L = 0; while (L < 4 && r(0, L)) L++;
        if (L < 2 || L > 3) continue;
        for (const sh of [1, -1]) {
          let ok = true;
          for (let k = 0; k <= 1 && ok; k++) if (!band(-k, 0, L) || !band(1 + k, sh, L)) ok = false;   // 錯開前後都至少直直的 2 格、寬度一樣（第 260 項：原本要 4 格，錯開後很快就轉彎的地方會漏掉）
          if (!ok) continue;
          const fix = sh > 0 ? [at(1, 0), at(0, L)] : [at(1, L - 1), at(0, -1)];
          // 第 260 項：接縫上是民房的泥土小路（小路接到馬路的最後一格）→ 也可以鋪，小路只是短一格
          if (fix.every(([X, Y]) => soft(X, Y) || boxHere(X, Y) || (free(X, Y) && housePath.has(Y * W + X)))) for (const [X, Y] of fix) pave(X, Y);
        }
      }
      trimSpurs();                                            // 第 260 項：接縫補完後可能露出新的凸角 → 再修一次
      sidewalk();                                            // 鋪成馬路的草地旁邊，補上人行道
    }
    // 鎮暴警察：從超市、辦公室、公園裡隨機挑 2 個地方
    riotSpots.sort(() => Math.random() - .5).slice(0, 2).forEach(placeRiot);
    // ⑦ 路燈：沿著路，每盞至少隔 9 格；只放在緊鄰馬路的格子
    const cand = [];
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      if (get(x, y) !== T_G || zone[y * W + x] === 0 || occ[y * W + x] === 2 || occ[y * W + x] === 5) continue;   // 第 220 項：森林裡的路不放路燈
      if (!(isRoad(x - 1, y) || isRoad(x + 1, y) || isRoad(x, y - 1) || isRoad(x, y + 1))) continue;
      if (noLamp.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) continue;
      cand.push([x, y]);
    }
    cand.sort(() => Math.random() - .5);
    const placed = [];
    // 第 204 項：擋在入口的位置（民房的小路上、門口 2 格內）不放路燈 → 往旁邊挪到 3 格內最近的空位（不刪掉）
    const doorXY = [...doors].map(s => s.split(',').map(Number));
    //   也包含：一條窄窄的泥土小路（菜園等）從這一格旁邊接進來、對面就是馬路＝小路的路口
    const dirt = (x, y) => zone[y * W + x] === 7;
    const pathMouth = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => dirt(x + a, y + b) && isRoad(x - a, y - b) && !(dirt(x + a + b, y + b + a) && dirt(x + a - b, y + b - a)));
    const blocksEntry = (x, y) => housePath.has(y * W + x) || pathMouth(x, y) || doorXY.some(([dx, dy]) => Math.abs(dx - x) + Math.abs(dy - y) <= 2);
    const spaced = (x, y) => !placed.some(([px, py]) => Math.abs(px - x) < 9 && Math.abs(py - y) < 9);
    for (let [x, y] of cand) {
      if (!spaced(x, y)) continue;
      if (blocksEntry(x, y)) {
        let best = null, bd = 1e9;
        for (const [cx, cy] of cand) { const d = Math.max(Math.abs(cx - x), Math.abs(cy - y)); if (d <= 3 && d < bd && !blocksEntry(cx, cy) && spaced(cx, cy)) { bd = d; best = [cx, cy]; } }
        if (!best) continue;                                  // 附近都沒有空位：這一盞讓給別的候選位置
        [x, y] = best;
      }
      placed.push([x, y]);
      const r = Math.random(), mode = r < .4 ? 'off' : r < .65 ? 'faulty' : 'on';   // 第 192 項：壞掉 40%、故障（閃爍＋噴電光）25%、正常亮 35%
      lamps.push({ x: x * TILE + 8, y: y * TILE + 8, mode, seed: Math.random() * 100 });
    }
    // 路上的廢棄車：只停在 3 格寬、橫向的路中間（不會把 2 格寬的支線堵死）
    for (let i = 0, n = 0; i < 300 && n < 30; i++) {
      const x = ri(3, W - 5), y = ri(3, H - 4);
      if (![0, 1].every(d => isRoad(x + d, y) && isRoad(x + d, y - 1) && isRoad(x + d, y + 1)) || !isRoad(x - 1, y) || !isRoad(x + 2, y)) continue;
      if (get(x, y) !== T_G || get(x + 1, y) !== T_G) continue;
      putCar(x, y); n++;
    }
    // ⑧ 第 220 項：小鎮形狀外面變成森林（擋路、擋視線）。穿出去的主幹道留著（森林裡的路，通到地圖邊的檢查站）
    //   緊貼小鎮那兩排：大樹（樹冠每一幀畫）和茂密的灌木叢混在一起；再往外：整片密林（畫圖時用地圖底圖上的樹冠，見 05_maprender.js）
    //   灌木叢、密林都用「牆」這種格子（走不過去、看不穿）；畫的時候依 land 畫成樹叢，不是水泥牆
    const fd = new Uint8Array(W * H).fill(255), q = [];
    for (let i = 0; i < W * H; i++) if (land[i]) { fd[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = i / W | 0; if (fd[i] >= 3) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || fd[j] !== 255) continue; fd[j] = fd[i] + 1; q.push(j); } }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (land[i] || isRoad(x, y) || zone[i] === 1) continue;   // 第 233 項：馬路旁的人行道也留著
      const v = get(x, y); if (!(v === T_G || v === T_TREE || v === T_BUSH)) continue;
      set(x, y, fd[i] <= 2 && Math.random() < (fd[i] === 1 ? .45 : .3) ? T_TREE : T_WALL);
    }
    G.forestDist = fd;                                        // 給封鎖線用（線可以穿過森林，森林本身就擋住了）
  };
