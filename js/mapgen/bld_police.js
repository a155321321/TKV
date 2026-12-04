'use strict';
// ===== 地圖產生：警察局（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ---- 第 157 項：警察局（2×2 或 3×1 個街區）----
  //   主建築（大廳＋服務台＋等候椅、辦公區、槍械室、證物室、往 2F 宿舍和地下室拘留室的樓梯）＋警車停車場（矮牆＋鐵欄杆圍起來，正門有拒馬）
  //   2F 宿舍、地下室在「二樓／地下室」那一段另外蓋（樓梯間的位置先在這裡留好：b.wellSpots）
MG.makePolice = function (G, x0, y0, w, h) {
  const { W, H, furn, get, set, setZ, putFurn, buildings, doors, cars, putCar, noBarrier, noLamp, policeArea, building, nearDoor, guard, innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const four = h > 12;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      setZ(x, y, edge ? 1 : 5); set(x, y, T_G); furn[y * W + x] = 0;
    }
    noLamp.push([x0, y0, x0 + w - 1, y0 + h - 1]); noBarrier.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 主建築：2×2 → 上面一整排（寬 w、高 12）；3×1 → 左邊 26 格寬、整個街區高
    const bx = x0, by = y0, bw = four ? w : 26, bh = four ? 12 : h;
    building(bx, by, bw, bh, 'police');
    const b = buildings[buildings.length - 1];
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    const door2 = (x, y, ox, oy) => { for (const [dx, dy] of oy ? [[0, 0], [1, 0]] : [[0, 0], [0, 1]]) { set(x + dx, y + dy, T_FLOOR); doors.add((x + dx) + ',' + (y + dy)); if (get(x + dx + ox, y + dy + oy) !== T_FLOOR) set(x + dx + ox, y + dy + oy, T_G); } };
    const mainX = bx + (bw >> 1) - 1;
    if (by + bh < H - 1) door2(mainX, by + bh - 1, 0, 1);                    // 正門（南邊）
    if (four) door2(Math.random() < .5 ? bx : bx + bw - 1, iy + ih - 3, Math.random() < .5 ? -1 : 1, 0);   // 側門
    else door2(bx + bw - 1, iy + ih - 3, 1, 0);                               // 3×1：東邊的門通往停車場
    // 槍械室（左上角）、證物室（右上角）：5×4 的小房間
    innerWall(ix + 5, iy, ix + 5, iy + 4); innerWall(ix, iy + 4, ix + 5, iy + 4); innerDoor(ix + 2, iy + 4, ix + 3, iy + 4);
    furnIf(ix + 1, iy, 3, 1, FURN.GUN_RACK); contIf('gunlocker', ix, iy + 1); if (Math.random() < .6) contIf('gunlocker', ix + 4, iy + 1);
    const ex = ix + iw - 5;
    innerWall(ex - 1, iy, ex - 1, iy + 4); innerWall(ex - 1, iy + 4, ix + iw - 1, iy + 4); innerDoor(ex + 1, iy + 4, ex + 2, iy + 4);
    furnIf(ex + 1, iy, 3, 1, FURN.SHELF); for (let k = ri(2, 3); k > 0; k--) contIf('evidence', ex + rnd(5), iy + 1 + rnd(2));
    b.wellSpots = [{ c0: ix + 6, r0: iy }, { c0: ex - 6, r0: iy }];            // 往 2F、往地下室的樓梯間（5×5）
    b.rooms = { armory: [ix, iy, ix + 4, iy + 3], evidence: [ex, iy, ix + iw - 1, iy + 3] };   // 第 221 項：槍械室、證物室的範圍（格子，含邊界；「探索警察局」任務用）
    // 大廳：服務台（長櫃台）＋等候椅；辦公區：辦公桌、檔案櫃（不擋到樓梯間）
    const ly = iy + ih - 3;
    furnIf(mainX - 1, ly, 4, 1, FURN.REGISTER); contIf('desk', mainX + rnd(2), ly - 1);
    for (const sx of [ix + 1, ix + iw - 3]) furnIf(sx, iy + ih - 1, 2, 1, FURN.BENCH);
    for (let k = 0; k < 4; k++) { const dx = ix + 1 + rnd(iw - 3), dy = iy + 6 + rnd(Math.max(1, ih - 8)); if (Math.abs(dx - mainX) > 3 && furnIf(dx, dy, 2, 1, FURN.DESK) && Math.random() < .6) contIf('desk', dx + rnd(2), dy + 1); }
    for (let k = 0; k < 2; k++) contIf('filing', ix + rnd(iw), iy + 5 + rnd(Math.max(1, ih - 6)));
    // 停車場（矮牆＋鐵欄杆圍起來）
    const px0 = four ? x0 + 1 : bx + bw, py0 = four ? by + bh : y0 + 1, px1 = x0 + w - 2, py1 = y0 + h - 2;
    const gateW = 4, gateX = px0 + 2 + rnd(Math.max(1, px1 - px0 - gateW - 3));   // 第 171 項：正門的位置隨機（不一定在中間）
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const edge = four ? x === px0 || x === px1 || y === py1 : x === px1 || y === py1 || y === py0;   // 3×1：靠建築那一邊不圍（建築的側門直接通到停車場）
      if (!edge || get(x, y) !== T_G) continue;
      if (y === py1 && x >= gateX && x < gateX + gateW) continue;                // 正門
      putFurn(x, y, 1, 1, FURN.POLICE_FENCE);
    }
    const side = four ? (Math.random() < .5 ? px0 : px1) : px1, sy = py0 + 2 + rnd(Math.max(1, py1 - py0 - 4));   // 側面的小門
    for (const yy of [sy]) if (get(side, yy) === T_FURN) { set(side, yy, T_G); furn[yy * W + side] = 0; }
    putFurn(gateX, py1, 1, 1, FURN.BARRICADE); if (Math.random() < .6) putFurn(gateX + gateW - 1, py1, 1, 1, FURN.JERSEY);   // 正門的拒馬、護欄（只擋一半）
    // 警車：停在停車場裡（黑白車身、車頂警示燈；有的燈還在閃）
    for (let k = 0, n = 0; k < 40 && n < ri(2, 4); k++) {
      const cx = px0 + 1 + rnd(Math.max(1, px1 - px0 - 2)), cy = py0 + 1 + rnd(Math.max(1, py1 - py0 - 2));
      if (get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !nearDoor(cx, cy) && !nearDoor(cx + 1, cy) && cy !== py1 - 1) { putCar(cx, cy); const c = cars[cars.length - 1]; c.police = true; c.flash = Math.random() < .5; n++; }
    }
    // 敵人：只有吐彈凝膠系（停車場、門口：小吐彈凝膠；1F：吐彈凝膠＋小吐彈凝膠）
    for (let i = ri(2, 3); i > 0; i--) guard('spitlow', px0 + 1, py0 + 1, Math.max(1, px1 - px0 - 1), Math.max(1, py1 - py0 - 1), T_G);
    for (let i = 0; i < 2; i++) guard('raider', ix, iy + 5, iw, Math.max(1, ih - 5));
    for (let i = ri(1, 2); i > 0; i--) guard('spitlow', ix, iy + 5, iw, Math.max(1, ih - 5));
    policeArea.push([x0 - 2, y0 - 2, x0 + w + 1, y0 + h + 1]);
  };
