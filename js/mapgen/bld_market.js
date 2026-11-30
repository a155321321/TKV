'use strict';
// ===== 地圖產生：超市（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 超市：3 種格局隨機挑一種；物資多，有 3 個守衛
MG.makeMarket = function (G, x0, y0, w, h) {
  const { putFurn, building, riotSpots, guard, innerWall, innerDoor, furnIf, contIf } = G;   // 用到的共用變數、小工具（見 ctx.js）
    building(x0, y0, w, h, 'market');
    const ix = x0 + 1, iy = y0 + 1, v = rnd(3);
    if (v === 0) {                                            // A：兩排橫的貨架＋收銀台
      for (const row of [iy + 1, iy + 4]) for (const sx of [ix + 1, ix + 8, ix + 15]) {
        putFurn(sx, row, 5, 1, FURN.SHELF);
        if (Math.random() > .3) contIf('shelf', sx + rnd(5), row + 1);
        if (Math.random() > .5) contIf('shelf', sx + rnd(5), row - 1);
      }
      furnIf(ix + 6, iy + 6, 2, 1, FURN.REGISTER); furnIf(ix + 13, iy + 6, 2, 1, FURN.REGISTER);
      contIf('register', ix + 8, iy + 6); if (Math.random() > .4) contIf('register', ix + 15, iy + 6);
    } else if (v === 1) {                                     // B：直的貨架一排排，收銀台在右側
      for (const sx of [ix + 2, ix + 6, ix + 10, ix + 14, ix + 18]) {
        furnIf(sx, iy + 1, 1, 4, FURN.SHELF);
        if (Math.random() > .3) contIf('shelf', sx + 1, iy + 1 + rnd(4));
        if (Math.random() > .5) contIf('shelf', sx - 1, iy + 1 + rnd(4));
      }
      for (const ry of [iy + 1, iy + 4]) { furnIf(ix + 22, ry, 1, 2, FURN.REGISTER); contIf('register', ix + 21, ry); }
    } else {                                                  // C：前面賣場、後面用內牆隔出倉庫（從一個小門進去）
      innerWall(ix, iy + 3, ix + w - 3, iy + 3);
      const dx = ix + 4 + rnd(w - 10); innerDoor(dx, iy + 3, dx + 1, iy + 3);
      for (let k = 0; k < 6; k++) contIf(Math.random() < .25 ? 'milcrate' : 'crate', ix + rnd(w - 2), iy + rnd(3));   // 倉庫：很多箱子
      for (const sx of [ix + 1, ix + 8, ix + 15]) { if (furnIf(sx, iy + 5, 5, 1, FURN.SHELF)) { if (Math.random() > .3) contIf('shelf', sx + rnd(5), iy + 4); if (Math.random() > .5) contIf('shelf', sx + rnd(5), iy + 6); } }
      furnIf(ix + 9, iy + 7, 2, 1, FURN.REGISTER); contIf('register', ix + 11, iy + 7);
    }
    for (let i = 0; i < 3; i++) guard('raider', ix, iy, w - 2, h - 2);
    riotSpots.push([ix, iy, w - 2, h - 2, T_FLOOR]);
  };
