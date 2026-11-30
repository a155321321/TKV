'use strict';
// ===== 地圖產生：廢棄大倉庫（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ---- 第 158 項：廢棄大倉庫（2×2 或 3×2 個街區）----
  //   外圈人行道 → 裡面一圈鐵網（南邊有大門、其他邊有 2～3 個破洞）→ 貨場（水泥地、疊起來的大貨櫃）→ 中間是倉庫本體（只有 1F）
  //   倉庫：南面一排鐵捲門（大多關著，1～2 個拉起一半可以進去）、側面鐵門；裡面一排排高貨架、堆高機、棧板、工作台、角落一間管理室
MG.makeWarehouse = function (G, x0, y0, w, h, allowed = ['s', 'w', 'e']) {   // allowed：外面確定有路的邊（第 176 項）；回傳大門開在哪一邊
  const { W, H, zone, furn, get, set, setZ, putFurn, containers, buildings, doors, bigCars, noBarrier, noLamp, yards, building, nearDoor, addContainer, riotSpots, guard, innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      setZ(x, y, edge ? 1 : 6); set(x, y, T_G); furn[y * W + x] = 0;
    }
    noBarrier.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 鐵網（40）＋大門的門柱（45）
    const fx0 = x0 + 1, fy0 = y0 + 1, fx1 = x0 + w - 2, fy1 = y0 + h - 2;
    // 第 171 項：大門開在南、西、東其中一邊（外面要有路：不在地圖最邊邊），位置在那一邊上完全隨機（離轉角至少 2 格，門柱放得下）
    const sideOK = { s: y0 + h < H - 3, w: x0 > 3, e: x0 + w < W - 4 };
    const gs = ['s', 'w', 'e'].filter(s => sideOK[s] && allowed.includes(s)), gSide = gs.length ? gs[rnd(gs.length)] : 's';
    const ga = gSide === 's' ? fx0 + 2 + rnd(Math.max(1, fx1 - fx0 - 7)) : fy0 + 2 + rnd(Math.max(1, fy1 - fy0 - 7));   // 大門從第幾格開始（5 格寬）
    const onGateLine = (x, y) => gSide === 's' ? y === fy1 : gSide === 'w' ? x === fx0 : x === fx1;
    const along = (x, y) => gSide === 's' ? x : y;
    const isGate = (x, y) => onGateLine(x, y) && along(x, y) >= ga && along(x, y) < ga + 5;
    const isPost = (x, y) => onGateLine(x, y) && (along(x, y) === ga - 1 || along(x, y) === ga + 5);
    const holes = new Set();
    for (const side of ['n', 's', 'w', 'e'].filter(s => s !== gSide).sort(() => Math.random() - .5).slice(0, ri(2, 3))) {   // 破洞：2 格寬，開在沒有大門的邊
      if (side === 'n' || side === 's') { const x = fx0 + 3 + rnd(fx1 - fx0 - 6), y = side === 'n' ? fy0 : fy1; holes.add(x + ',' + y); holes.add((x + 1) + ',' + y); }
      else { const x = side === 'w' ? fx0 : fx1, y = fy0 + 3 + rnd(fy1 - fy0 - 6); holes.add(x + ',' + y); holes.add(x + ',' + (y + 1)); }
    }
    for (let y = fy0; y <= fy1; y++) for (let x = fx0; x <= fx1; x++) {
      if (!(x === fx0 || x === fx1 || y === fy0 || y === fy1) || holes.has(x + ',' + y)) continue;
      if (isGate(x, y)) continue;                                                // 大門（5 格寬，開著）
      putFurn(x, y, 1, 1, isPost(x, y) ? FURN.GATE_POST : FURN.FENCE);
    }
    // 第 160 項：大門前面那段人行道改成水泥車道（貨車進出），倉庫範圍裡不放路燈（外圍四個角除外）
    for (let k = ga - 1; k <= ga + 5; k++) { if (gSide === 's') setZ(k, y0 + h - 1, 6); else setZ(gSide === 'w' ? x0 : x0 + w - 1, k, 6); }
    noLamp.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 倉庫本體：大門開在側邊時，那一側的貨場加寬到 5 格（貨車開得進去）
    const bx = gSide === 'w' ? x0 + 7 : x0 + 5, by = y0 + 3, bw = gSide === 's' ? w - 10 : w - 12, bh = h - 10;
    yards.push({ x0, y0, x1: x0 + w - 1, y1: y0 + h - 1, gSide, ga, rollY: by + bh, bx, bw });
    building(bx, by, bw, bh, 'warehouse');
    const b = buildings[buildings.length - 1]; b.rollers = [];
    const yS = by + bh - 1, nR = bw >= 28 ? 4 : 3, seg = Math.floor((bw - 2) / nR);
    const openSet = new Set([rnd(nR)]); if (Math.random() < .5) openSet.add(rnd(nR));
    for (let i = 0; i < nR; i++) {                                               // 鐵捲門（4 格寬）
      const rx = bx + 1 + i * seg + Math.floor((seg - 4) / 2), open = openSet.has(i);
      b.rollers.push({ x: rx, w: 4, open });
      if (open) for (let k = 0; k < 4; k++) { set(rx + k, yS, T_FLOOR); doors.add((rx + k) + ',' + yS); set(rx + k, yS + 1, T_G); }
    }
    const sideDoors = [2, 3].sort(() => Math.random() - .5).slice(0, ri(1, 2));
    if (gSide === 'w' && !sideDoors.includes(2)) sideDoors.push(2);             // 大門那一側的牆一定有一個鐵門（第 171 項）
    if (gSide === 'e' && !sideDoors.includes(3)) sideDoors.push(3);
    for (const s of sideDoors) {                                                 // 側面的鐵門（2 格）
      const x = s === 2 ? bx : bx + bw - 1, ox = s === 2 ? -1 : 1, y = by + 2 + rnd(bh - 6);
      for (const dy of [0, 1]) { set(x, y + dy, T_FLOOR); doors.add(x + ',' + (y + dy)); set(x + ox, y + dy, T_G); }
    }
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    // 管理室：左上或右上角一間 6×4 的小房間（辦公桌、檔案櫃）；也是鎮暴點的候選地點
    const left = Math.random() < .5, rx0 = left ? ix : ix + iw - 6, wallX = left ? ix + 6 : ix + iw - 7;
    innerWall(wallX, iy, wallX, iy + 4); innerWall(Math.min(rx0, wallX), iy + 4, Math.max(rx0 + 5, wallX), iy + 4);
    innerDoor(rx0 + 2, iy + 4, rx0 + 3, iy + 4);
    furnIf(rx0 + 1, iy + 1, 2, 1, FURN.DESK); contIf('desk', rx0 + 1 + rnd(2), iy + 2); contIf('filing', left ? rx0 + 5 : rx0, iy);
    riotSpots.push([rx0, iy, 6, 4, T_FLOOR]);
    const inOffice = (x, y) => x >= Math.min(rx0, wallX) - 1 && x <= Math.max(rx0 + 5, wallX) + 1 && y <= iy + 5;
    // 高貨架：一排一排（每段 5 格，中間留 2 格的走道），下面的走道放倉庫木箱；最南邊 3 排是裝卸區，不放貨架
    for (let ry = iy + 1; ry <= iy + ih - 4; ry += 3) for (let sx = ix + 1; sx + 4 <= ix + iw - 2; sx += 7) {
      let ok = true; for (let k = 0; k < 5; k++) if (inOffice(sx + k, ry)) ok = false;
      if (!ok || !furnIf(sx, ry, 5, 1, FURN.RACK)) continue;
      if (Math.random() < .55) contIf('wcrate', sx + rnd(5), ry + 1);
    }
    // 裝卸區：堆高機、棧板、工作台＋工具箱
    const ly = iy + ih - 3;
    for (let k = 0, n = 0; k < 30 && n < ri(1, 2); k++) if (furnIf(ix + 2 + rnd(iw - 5), ly + rnd(2), 2, 1, FURN.FORKLIFT)) n++;
    for (let k = 0, n = 0; k < 40 && n < ri(3, 5); k++) { const px = ix + 1 + rnd(iw - 2), py = ly + rnd(3); if (furnIf(px, py, 1, 1, FURN.PALLET)) { n++; if (Math.random() < .4) contIf('wcrate', px + (Math.random() < .5 ? -1 : 1), py); } }
    const benchX = left ? ix + iw - 1 : ix;                                     // 工作台靠在沒有管理室的那一邊牆上
    if (furnIf(benchX, ly - 2, 1, 2, FURN.WORKBENCH)) { contIf('toolbox', benchX + (left ? -1 : 1), ly - 2); contIf('toolbox', benchX + (left ? -1 : 1), ly - 1); }
    for (let k = 0; k < 20; k++) { const tx = ix + 1 + rnd(iw - 2), ty = ly + rnd(3); if (get(tx, ty) === T_FLOOR && !nearDoor(tx, ty)) { addContainer('toolbox', tx, ty); break; } }
    // 貨場的大貨櫃（每個 1×4 格，用大型車輛的方式畫；有的並排兩個看起來像一大疊）
    const nearGate = (x, y) => (gSide === 's' ? y >= fy1 - 2 : gSide === 'w' ? x <= fx0 + 2 : x >= fx1 - 2) && along(x, y) >= ga - 1 && along(x, y) <= ga + 5;
    const boxOK = tiles => tiles.every(([x, y]) => get(x, y) === T_G && zone[y * W + x] === 6 && !nearDoor(x, y) && !nearGate(x, y) && !(y <= yS + 2 && y > yS));
    const putBox = (x, y, vert) => {
      const tiles = []; for (let i = 0; i < 4; i++) tiles.push(vert ? [x, y + i] : [x + i, y]);
      if (!boxOK(tiles)) return false;
      for (const [tx, ty] of tiles) set(tx, ty, T_BIG);
      const v = { kind: 'box', x, y, len: 4, vert, dir: Math.random() < .5 ? 1 : -1, col: rnd(4), open: Math.random() < .3 };
      bigCars.push(v);
      if (v.open) {                                                              // 門開著：門口那格可以搜（和貨車的貨櫃一樣）
        const ex = vert ? x : (v.dir > 0 ? x + 4 : x - 1), ey = vert ? (v.dir > 0 ? y + 4 : y - 1) : y;
        if (get(ex, ey) === T_G && !containers.some(c => c.tx === ex && c.ty === ey)) containers.push({ kind: 'cargo', name: CONTAINER_NAME.cargo, tx: ex, ty: ey, x: ex * TILE + 8, y: ey * TILE + 9, items: rollLoot('cargo'), found: 0, revealT: 0, opened: false });
        else v.open = false;
      }
      return true;
    };
    for (let k = 0, n = 0; k < 40 && n < ri(2, 3); k++) {                       // 南邊的貨場（橫放，有時疊兩排）
      const x = fx0 + 1 + rnd(fx1 - fx0 - 5), y = yS + 3 + rnd(Math.max(1, fy1 - yS - 4));
      if (putBox(x, y, false)) { n++; if (Math.random() < .5) putBox(x, y + 1, false) || putBox(x, y - 1, false); }
    }
    for (const sx of [fx0 + 1, fx1 - 1]) for (let k = 0, n = 0; k < 20 && n < ri(1, 2); k++) if (putBox(sx, fy0 + 2 + rnd(Math.max(1, bh - 4)), true)) n++;   // 兩側（直放，靠著鐵網）
    for (let k = 0; k < 2; k++) { const x = fx0 + 1 + rnd(fx1 - fx0 - 1), y = yS + 2 + rnd(Math.max(1, fy1 - yS - 2)); if (get(x, y) === T_G) addContainer('wcrate', x, y); }
    // 敵人：貨場有跳跳凝膠；倉庫裡有巨型晶殼獸（站在遠處射你）、吐彈凝膠、小吐彈凝膠
    for (let i = ri(2, 3); i > 0; i--) guard('dog', fx0 + 1, fy0 + 1, fx1 - fx0 - 1, fy1 - fy0 - 1, T_G);
    guard('heavy', ix, iy, iw, ih);
    for (let i = 0; i < 2; i++) guard('raider', ix, iy, iw, ih);
    for (let i = ri(2, 3); i > 0; i--) guard('spitlow', ix, iy, iw, ih);
    return gSide;
  };
