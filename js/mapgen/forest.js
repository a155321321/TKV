'use strict';
// ===== 地圖產生：林場的地形（第 7 步從 genMap 的主流程搬出來，內容沒改）=====
// 每一段的開頭從 G（生成中的地圖）取出要用的變數；這一段新產生、後面步驟會用到的，在結尾放回 G。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // 林場：樹長成一叢一叢的樹林，中間留通道；中央有圍起來的營地，外圍散落小木屋。回傳營地範圍（camp）
MG.forest = function (G) {
  const { W, H, set, containers, buildings, building, addContainer, placeRiot, furnishCabin } = G;   // 用到的共用變數、小工具（見 ctx.js）
    let camp = null;                                           // 中央營地的範圍
    // 林場：樹長成一叢一叢的樹林，中間留通道；中央有圍起來的營地，外圍散落小木屋
    for (let k = 0; k < 98; k++) {
      const cx0 = ri(2, W - 3), cy0 = ri(2, H - 3), rad = rr(1.2, 3.2);
      for (let y = Math.floor(cy0 - rad); y <= cy0 + rad; y++) for (let x = Math.floor(cx0 - rad); x <= cx0 + rad; x++)
        if (Math.hypot(x - cx0, y - cy0) <= rad && Math.random() < .85) set(x, y, T_TREE);
    }
    for (let i = 0; i < 78; i++) set(ri(1, W - 2), ri(1, H - 2), T_TREE);   // 零星幾棵
    const cx = W >> 1, cy = H >> 1;
    for (let y = cy - 7; y <= cy + 7; y++) for (let x = cx - 11; x <= cx + 11; x++) set(x, y, T_G);
    for (let x = cx - 10; x <= cx + 10; x++) if (Math.abs(x - cx) > 1) { set(x, cy - 6, T_WALL); set(x, cy + 6, T_WALL); }
    for (let y = cy - 6; y <= cy + 6; y++) if (Math.abs(y - cy) > 1) { set(cx - 10, y, T_WALL); set(cx + 10, y, T_WALL); }
    building(cx - 4, cy - 3, 9, 6, 'cabin');
    camp = { x: (cx - 9) * TILE, y: (cy - 5) * TILE, w: 19 * TILE, h: 11 * TILE };
    addContainer('safe', cx, cy);
    // 任務進行到「失落的無線電」，而且玩家還沒拿到時，無線電會出現在營地保險箱裡
    const owned = [...save.stash, ...save.loadout.bag].some(it => it && it.id === 'radio');
    if (curTask() && curTask().items && curTask().items.some(e => e[0] === 'radio') && !owned)
      containers[containers.length - 1].items.unshift(makeItem('radio'));
    for (let i = 0; i < 4; i++) addContainer('crate', cx - 8 + rnd(16), Math.random() < .5 ? cy - 5 : cy + 5);
    let made = 0;
    for (let tries = 0; tries < 120 && made < 18; tries++) {
      const bw = ri(6, 8), bh = ri(5, 7), bx = ri(3, W - bw - 3), by = ri(3, H - bh - 3);
      if (bx + bw > cx - 13 && bx < cx + 13 && by + bh > cy - 9 && by < cy + 9) continue;   // 不要蓋在營地上
      building(bx, by, bw, bh, 'cabin'); furnishCabin(bx, by, bw, bh); made++;
    }
    // 鎮暴警察：挑 1～2 間小木屋（不含營地中央那間），各守 1 個軍用物資箱
    buildings.filter(b => b.type === 'cabin' && Math.abs(b.x + b.w / 2 - cx) > 12).sort(() => Math.random() - .5).slice(0, ri(1, 2))
      .forEach(b => placeRiot([b.x + 1, b.y + 1, b.w - 2, b.h - 2, T_FLOOR]));
    return camp;
};
