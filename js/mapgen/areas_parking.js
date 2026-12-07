'use strict';
// ===== 地圖產生：大停車場（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 大停車場（1 個街區）：一排排停車格，停了很多廢棄車（掩體多，但物資少）
  // 第 123 項：車道是直的（車子的圖是橫的，車頭朝車道停）
  //   第 lx+1～2 列：停車格（朝右）｜lx+3～4：車道（往上）｜lx+5～6：停車格（朝左）｜lx+7～8：停車格（朝右，和左邊背對背）｜lx+9～10：車道（往下）
  //   中間背對背那兩列的最上面：花圃＋繳費機；兩條車道的上下兩端接人行道（出入口）
MG.makeParkingLot = function (G, lx, ly) {
  const { W, H, zone, get, setZ, putFurn, putCar, parkLots, addContainer, noLamp } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 5);
    // 第 238 項：車道口——外面是馬路的那一頭，把人行道換成柏油（2 格寬，接到馬路），看得出是出入口；車道口左右 1 格內不放路燈
    //   外面不是馬路的那一頭（沒有出口）：畫圖時在車道盡頭畫一道白色停止線（見 05_maprender.js 的 drawParkingLot）
    const isRd = (x, y) => x >= 0 && y >= 0 && x < W && y < H && zone[y * W + x] === 0;
    const exits = [];
    for (const [ey, oy] of [[ly + 9, ly + 10], [ly, ly - 1]]) for (const ex of [lx + 3, lx + 9]) {
      if (!isRd(ex, oy) || !isRd(ex + 1, oy)) continue;
      setZ(ex, ey, 5); setZ(ex + 1, ey, 5);
      noLamp.push([ex - 1, ey, ex + 2, ey]);
      exits.push([ex, ey]);
    }
    putFurn(lx + 5, ly + 1, 3, 1, FURN.PLANTER); putFurn(lx + 8, ly + 1, 1, 1, FURN.PAY_MACHINE);   // 花圃、繳費機
    const stalls = [];
    for (let y = ly + 1; y <= ly + 8; y++) stalls.push([lx + 1, y, 1]);      // [左邊那格的 x, y, 車頭方向]
    for (let y = ly + 2; y <= ly + 8; y++) { stalls.push([lx + 5, y, -1]); stalls.push([lx + 7, y, 1]); }
    const empty = [];
    for (const [x, y, d] of stalls) { if (Math.random() < .45 && get(x, y) === T_G && get(x + 1, y) === T_G) putCar(x, y, d); else empty.push([x, y]); }
    const lot = { lx, ly, stalls, handicap: [lx + 1, ly + 8], exits };             // 靠出入口的那一格是身障車位
    parkLots.push(lot);
    if (empty.length && Math.random() < .6) { const [x, y] = empty[rnd(empty.length)]; addContainer('crate', x + rnd(2), y); }
  };
