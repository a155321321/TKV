'use strict';
// ===== 地圖產生：民房、小木屋的家具（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 小木屋：一房（床）或隔出一間儲藏間（放箱子）
MG.furnishCabin = function (G, bx, by, bw, bh) {
  const { innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    if (iw >= 5 && Math.random() < .5) {
      const wx = ix + iw - 2; innerWall(wx, iy, wx, iy + ih - 1); innerDoor(wx, iy + (ih >> 1));
      for (let k = 0; k < 2; k++) contIf('crate', wx + 1, iy + rnd(ih));
    } else furnIf(ix, iy, 2, 1, FURN.BED);
  };

  // 民房：床、流理台、冰箱
  // 民房：4 種格局隨機挑一種
MG.furnishHouse = function (G, bx, by, bw, bh) {
  const { get, set, doors, innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    const kitchen = () => { const kx = ix + iw - 2, ky = iy + ih - 1; if (furnIf(kx, ky, 2, 1, FURN.SINK) && Math.random() > .6) contIf('fridge', kx - 1, ky); };
    let v = rnd(4);
    if (v === 1 && iw < 5) v = 0;
    if (v === 2 && ih < 4) v = 0;
    if (v === 0) { furnIf(ix, iy, 2, 1, FURN.BED); kitchen(); }     // A：一房（床＋廚房）
    else if (v === 1) {                                       // B：兩房：內牆隔出臥室和客廳
      const wx = ix + (iw >> 1); innerWall(wx, iy, wx, iy + ih - 1);
      const dy = iy + (ih >> 1) - (ih >= 4 ? 1 : 0); innerDoor(wx, dy, wx, dy + (ih >= 4 ? 1 : 0));
      furnIf(ix, iy, 2, 1, FURN.BED);                                // 臥室：床
      furnIf(wx + 1, iy, 2, 1, FURN.SOFA); furnIf(ix + iw - 1, iy + ih - 1, 1, 1, FURN.ROUND_TABLE);   // 客廳：沙發、小桌子
      if (Math.random() > .5) contIf('cabinet', ix, iy + ih - 1);
    } else if (v === 2) {                                     // C：長條形：上面是浴室，下面是客廳
      innerWall(ix, iy + 1, ix + iw - 1, iy + 1);
      const dx = ix + rnd(Math.max(1, iw - 1)); innerDoor(dx, iy + 1, Math.min(dx + 1, ix + iw - 1), iy + 1);
      furnIf(ix, iy, 2, 1, FURN.BATHTUB);                               // 浴缸
      if (Math.random() > .4) contIf('cabinet', ix + iw - 1, iy);   // 浴室櫃
      furnIf(ix, iy + ih - 1, 2, 1, FURN.SOFA); furnIf(ix + iw - 1, iy + 2, 1, 1, FURN.BOOKCASE);   // 沙發、書櫃
      if (Math.random() > .4) contIf('cabinet', ix + iw - 2, iy + 2);
    } else {                                                  // D：被翻亂的屋子：櫃子倒在地上、外牆破一個洞
      furnIf(ix, iy, 2, 1, FURN.BED); kitchen();
      for (let k = 0; k < 2; k++) contIf('cabinet', ix + 1 + rnd(Math.max(1, iw - 2)), iy + 1 + rnd(Math.max(1, ih - 2)));   // 在房間中間 → 畫成倒下的
      const hx = bx + 1 + rnd(bw - 2); if (get(hx, by + bh - 1) === T_WALL) { set(hx, by + bh - 1, T_FLOOR); doors.add(hx + ',' + (by + bh - 1)); if (get(hx, by + bh) !== T_FLOOR) set(hx, by + bh, T_G); }   // 牆上的破洞
    }
  };
