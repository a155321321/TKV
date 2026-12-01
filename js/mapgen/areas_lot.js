'use strict';
// ===== 地圖產生：空地（荒地、倒塌的房子、營地……）（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ---- 第 161 項：空地（一個街區），4 種隨機挑一種 ----
  //   荒廢空地（樹、雜草）／倒塌的房子（地基、斷牆、碎磚堆）／菜園（田埂、枯掉的作物、稻草人、小工具棚）／臨時營地（帳篷、營火）
MG.makeLot = function (G, lx, ly) {
  const { W, furn, get, set, setZ, areaIs, addContainer } = G;   // 用到的共用變數、小工具（見 ctx.js）
    // 第 169 項：菜園改成另外蓋（1～2 個大塊的），空地只剩三種；空地上的小擺設都是「地上的裝飾」（格子還是空地，走得過去）
    const v = [0, 1, 3][rnd(3)], rand2 = (a, b) => a + rnd(b - a + 1);
    const deco = (x, y, k) => { if (get(x, y) === T_G && !furn[y * W + x]) furn[y * W + x] = k; };
    if (v === 0) {                                            // 荒廢空地
      for (let i = 0; i < 5; i++) set(lx + ri(2, 9), ly + ri(2, 7), T_TREE);
      if (Math.random() < .5) addContainer('crate', lx + ri(2, 9), ly + ri(2, 7));
    } else if (v === 1) {                                     // 倒塌的房子：地基（泥土色）＋零碎的斷牆＋碎磚堆
      const bw = rand2(6, 9), bh = rand2(5, 7), bx = lx + 1 + rnd(10 - bw + 1), by = ly + 1 + rnd(8 - bh + 1);
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
        setZ(x, y, 7);
        const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
        if (edge && Math.random() < .35) set(x, y, T_WALL);
      }
      for (let k = rand2(2, 4); k > 0; k--) deco(bx + 1 + rnd(bw - 2), by + 1 + rnd(bh - 2), FURN.RUBBLE);   // 碎磚堆（走得過去）
      if (Math.random() < .6) { const x = bx + 1 + rnd(bw - 2), y = by + 1 + rnd(bh - 2); if (get(x, y) === T_G) addContainer(Math.random() < .5 ? 'cabinet' : 'crate', x, y); }
      for (let i = 0; i < 2; i++) set(lx + ri(1, 10), ly + (Math.random() < .5 ? 1 : 8), T_TREE);
    } else {                                                 // 臨時營地：2～3 頂帳篷圍著營火
      const cx = lx + 4 + rnd(4), cy = ly + 4 + rnd(2);
      deco(cx, cy, FURN.CAMPFIRE);                                       // 營火（熄掉的，走得過去）
      const spots = [[cx - 3, cy - 2], [cx + 1, cy - 3], [cx + 2, cy + 1], [cx - 3, cy + 2]].sort(() => Math.random() - .5).slice(0, rand2(2, 3));
      for (const [tx, ty] of spots) if (areaIs(tx, ty, 2, 1, T_G) && !furn[ty * W + tx] && !furn[ty * W + tx + 1]) { furn[ty * W + tx] = FURN.TENT; furn[ty * W + tx + 1] = FURN.TENT; }   // 帳篷（2 格，走得過去）
      if (Math.random() < .6) addContainer('crate', cx + (Math.random() < .5 ? -1 : 1), cy + 1);
      for (let i = 0; i < 3; i++) { const x = lx + ri(1, 10), y = ly + (Math.random() < .5 ? 1 : 8); if (!furn[y * W + x]) set(x, y, T_TREE); }   // 第 210 項：樹不種在帳篷上（以前會蓋掉帳篷的半邊）
    }
  };
