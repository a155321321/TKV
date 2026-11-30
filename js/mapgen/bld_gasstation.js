'use strict';
// ===== 地圖產生：加油站（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 加油站（1 個街區）：水泥地、加油機兩排、一間便利商店（貨架、收銀台），有 1 個掠奪者守著
MG.makeGasStation = function (G, lx, ly) {
  const { setZ, putFurn, putCar, building, canFurn, addContainer, guard } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 6);
    building(lx + 5, ly + 1, 6, 5, 'shop');
    if (canFurn(lx + 6, ly + 2, 3, 1)) { putFurn(lx + 6, ly + 2, 3, 1, FURN.SHELF); addContainer('shelf', lx + 6 + rnd(3), ly + 3); }   // 不擋門口才放
    if (canFurn(lx + 9, ly + 4, 1, 1)) putFurn(lx + 9, ly + 4, 1, 1, FURN.REGISTER);
    addContainer('register', lx + 8, ly + 4);
    for (const px of [lx + 2, lx + 5, lx + 8]) putFurn(px, ly + 7, 1, 1, FURN.GAS_PUMP);   // 加油機
    if (Math.random() < .7) putCar(lx + 2, ly + 3);              // 停在加油機旁的廢棄車
    guard('raider', lx + 1, ly + 6, 10, 2, T_G);
  };
