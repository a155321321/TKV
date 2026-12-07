'use strict';
// ===== 地圖產生：辦公室（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 辦公室：4 種格局隨機挑一種；值錢的東西多，有 2 個守衛（內部範圍：x lx+1～lx+10、y ly+1～ly+8）
  // 第 159 項：辦公室改成 2 個街區（橫的，中間的馬路也蓋進去）＝ 27×10 格
  //   左半邊（x 1～10）、右半邊（x 16～25）各挑一種原本的格局；中間 x 11～15 是大廳（接待櫃台），大廳兩側用牆隔開、各開一個門
MG.makeOffice = function (G, lx, ly) {
  const { H, get, set, doors, building, riotSpots, guard, innerWall, innerDoor, furnIf, officeWing } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const OW = 12 + ROAD_PX;
    building(lx, ly, OW, 10, 'office');
    const ox = lx + 11, oy = ly + 9;                          // 大廳：南面正門（兩格）
    if (oy < H - 2) for (const dx of [1, 2]) { set(ox + dx, oy, T_FLOOR); doors.add((ox + dx) + ',' + oy); if (get(ox + dx, oy + 1) !== T_FLOOR) set(ox + dx, oy + 1, T_G); }
    for (const wx of [lx + 11, lx + 15]) {                    // 大廳兩側的牆＋門
      innerWall(wx, ly + 1, wx, ly + 8);
      const dy = ly + 2 + rnd(5); innerDoor(wx, dy, wx, dy + 1);
    }
    furnIf(lx + 12, ly + 6, 2, 1, FURN.REGISTER);                         // 接待櫃台（第 244 項：2 格寬，右邊留 1 格走道——大廳只有 3 格寬，3 格的櫃台會把正門進來的路整個堵死）
    officeWing(lx, ly, rnd(4)); officeWing(lx + 15, ly, rnd(4));
    for (let i = ri(3, 4); i > 0; i--) guard('raider', lx + 1, ly + 1, OW - 2, 8);
    riotSpots.push([lx + 1, ly + 1, OW - 2, 8, T_FLOOR]);
  };

  // 辦公室的一半（原本一整棟的 4 種格局）：lx 是這一半的左邊（x 1～10 是房間）
MG.officeWing = function (G, lx, ly, v) {
  const { innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const X = d => lx + d, Y = d => ly + d, desk = (dx, dy, cdy) => { if (furnIf(X(dx), Y(dy), 2, 1, FURN.DESK) && Math.random() > .3) contIf('desk', X(dx) + rnd(2), Y(cdy)); };
    if (v === 0) {                                            // A：用內牆隔成 3 間
      innerWall(X(6), Y(1), X(6), Y(8)); innerDoor(X(6), Y(3), X(6), Y(4));
      innerWall(X(7), Y(5), X(10), Y(5)); innerDoor(X(8), Y(5), X(9), Y(5));
      desk(2, 2, 3); desk(2, 6, 7); desk(8, 2, 3); desk(8, 7, 8);
      for (const [dx, dy] of [[5, 1], [1, 8], [10, 8], [10, 1]]) if (Math.random() > .35) contIf('filing', X(dx), Y(dy));
    } else if (v === 1) {                                     // B：開放式辦公區＋角落一間經理室
      desk(2, 2, 3); desk(5, 2, 3); desk(2, 5, 6); desk(5, 5, 6);
      innerWall(X(8), Y(1), X(8), Y(4)); innerWall(X(9), Y(4), X(10), Y(4)); innerDoor(X(8), Y(2), X(8), Y(3));
      desk(9, 1, 2); contIf('filing', X(10), Y(3));
      for (const [dx, dy] of [[1, 8], [10, 8]]) if (Math.random() > .3) contIf('filing', X(dx), Y(dy));
    } else if (v === 2) {                                     // C：中間一條走廊，上下各兩間小辦公室
      innerWall(X(1), Y(3), X(10), Y(3)); innerWall(X(1), Y(6), X(10), Y(6));
      innerWall(X(5), Y(1), X(5), Y(2)); innerWall(X(5), Y(7), X(5), Y(8));
      innerDoor(X(2), Y(3), X(3), Y(3), X(7), Y(3), X(8), Y(3), X(2), Y(6), X(3), Y(6), X(7), Y(6), X(8), Y(6));
      desk(2, 1, 2); desk(7, 1, 2); desk(2, 8, 7); desk(7, 8, 7);
      contIf('filing', X(1), Y(4)); contIf('filing', X(10), Y(5));
    } else {                                                  // D：會議室（長桌）＋茶水間＋小辦公室
      innerWall(X(6), Y(1), X(6), Y(8)); innerDoor(X(6), Y(6), X(6), Y(7));
      innerWall(X(7), Y(4), X(10), Y(4)); innerDoor(X(8), Y(4), X(9), Y(4));
      furnIf(X(2), Y(3), 3, 2, FURN.LONG_TABLE); contIf('filing', X(1), Y(1)); contIf('filing', X(1), Y(8));   // 會議長桌
      furnIf(X(7), Y(1), 2, 1, FURN.SINK); contIf('fridge', X(10), Y(1));                                 // 茶水間：流理台、冰箱
      desk(8, 8, 7);
    }
  };
