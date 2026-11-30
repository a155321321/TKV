'use strict';
// ===== 地圖產生：廢棄工地（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 廢棄工地（1 個街區）：泥土地、蓋到一半的牆（沒有屋頂）、建材堆
MG.makeConstruction = function (G, lx, ly) {
  const { set, setZ, putFurn, areaIs, addContainer } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 7);
    const bx = lx + 2, by = ly + 2, bw = 7, bh = 5;                  // 蓋到一半的建築：外牆有一半沒砌
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
      if (edge && Math.random() < .55) set(x, y, T_WALL);
    }
    for (let k = 0; k < 2; k++) { const x = lx + 1 + rnd(8), y = Math.random() < .5 ? ly + 1 : ly + 8; if (areaIs(x, y, 2, 1, T_G)) putFurn(x, y, 2, 1, FURN.LUMBER); }   // 建材堆
    for (let k = 0; k < 2; k++) addContainer('crate', bx + 1 + rnd(bw - 2), by + 1 + rnd(bh - 2));
  };
