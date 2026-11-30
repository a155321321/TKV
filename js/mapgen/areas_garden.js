'use strict';
// ===== 地圖產生：菜園（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ---- 第 169 項：菜園（2×1 或 1×2 個街區，中間的馬路也變成田）----
  //   外圈人行道 → 一圈矮木籬笆（擋路，留 2～3 個 2 格寬的缺口）→ 一大片田（田埂＋枯掉的作物）、1～2 個稻草人（走得過去）、一角一間小工具棚（裡面一個木箱）
MG.makeGarden = function (G, x0, y0, w, h, prot = () => false) {
  const { W, H, zone, furn, get, set, setZ, putFurn, fieldPaths, building, addContainer } = G;   // 用到的共用變數、小工具（見 ctx.js）
    // 第 175 項：菜園四周沒有馬路——菜園本身、外圈的人行道、四周緊鄰的馬路（往外 3 格）全部變成草地；第 176 項：受保護的路段（別的大門前面）不動
    const rx0 = Math.max(1, x0 - RW), ry0 = Math.max(1, y0 - RW), rx1 = Math.min(W - 2, x0 + w - 1 + RW), ry1 = Math.min(H - 2, y0 + h - 1 + RW);
    const inG = (x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
    for (let y = ry0; y <= ry1; y++) for (let x = rx0; x <= rx1; x++) {
      if (inG(x, y)) { setZ(x, y, 2); set(x, y, T_G); furn[y * W + x] = 0; }
      else if (zone[y * W + x] === 0 && get(x, y) === T_G && !prot(x, y)) setZ(x, y, 2);
    }
    // 不規則的田：從裡面的長方形開始，每一邊一段一段（2～4 格）隨機往外凸 1 格或往內縮 1～2 格；角落有時缺一塊
    const bx0 = x0 + 2, by0 = y0 + 2, bx1 = x0 + w - 3, by1 = y0 + h - 3;
    const wobble = n => { const o = []; let v = 0; while (o.length < n) { v = clamp(v + ri(-1, 1), -2, 1); for (let r = ri(2, 4); r > 0 && o.length < n; r--) o.push(v); } return o; };
    const offT = wobble(w), offB = wobble(w), offL = wobble(h), offR = wobble(h);   // 依「第幾欄／第幾列」查（從 x0、y0 算）
    const inMask = (x, y) => {
      if (x < x0 + 1 || x > x0 + w - 2 || y < y0 + 1 || y > y0 + h - 2) return false;   // 外面至少留一格放籬笆
      return y >= by0 - offT[x - x0] && y <= by1 + offB[x - x0] && x >= bx0 - offL[y - y0] && x <= bx1 + offR[y - y0];
    };
    const cut = [0, 1, 2, 3].filter(() => Math.random() < .5);                  // 缺一塊的角落
    const mask = new Set();
    for (let y = y0 + 1; y <= y0 + h - 2; y++) for (let x = x0 + 1; x <= x0 + w - 2; x++) {
      if (!inMask(x, y)) continue;
      const nearC = [[!inMask(x - 1, y) && !inMask(x, y - 1)], [!inMask(x + 1, y) && !inMask(x, y - 1)], [!inMask(x - 1, y) && !inMask(x, y + 1)], [!inMask(x + 1, y) && !inMask(x, y + 1)]];
      if (cut.some(c => nearC[c][0])) continue;
      mask.add(x + ',' + y);
    }
    const inF = (x, y) => mask.has(x + ',' + y);
    for (const k of mask) { const [x, y] = k.split(',').map(Number); setZ(x, y, 9); }   // 田
    for (let n = ri(1, 3); n > 0; n--) {                                         // 被雜草蓋過去的幾小塊（田埂斷掉）
      const ks = [...mask], [cx, cy] = ks[rnd(ks.length)].split(',').map(Number), r = rr(.8, 1.6);
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (inF(x, y) && Math.hypot(x - cx, y - cy) <= r) setZ(x, y, 2);
    }
    // 籬笆：田外面一圈（八個方向有碰到田的格子），跟著不規則的輪廓
    const fence = [];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (inF(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dx, dy]) => inF(x + dx, y + dy))) fence.push([x, y]);
    }
    const isFence = new Set(fence.map(([x, y]) => x + ',' + y)), gapsAt = [];
    const edgeFence = fence.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inF(x + dx, y + dy)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inF(x + dx, y + dy) && !isFence.has((x + dx) + ',' + (y + dy))));
    for (let n = ri(2, 3), tries = 0; n > 0 && tries < 60; tries++) {            // 缺口（2 格寬）
      const [x, y] = edgeFence[rnd(edgeFence.length)];
      if (gapsAt.some(([gx, gy]) => Math.abs(gx - x) + Math.abs(gy - y) < 6)) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).find(([a, b]) => isFence.has(a + ',' + b) && edgeFence.some(([p, q]) => p === a && q === b));
      if (!nb) continue;
      isFence.delete(x + ',' + y); isFence.delete(nb[0] + ',' + nb[1]); gapsAt.push([x, y]); n--;
    }
    const fallen = new Set(); for (let n = ri(1, 2); n > 0; n--) { const [x, y] = fence[rnd(fence.length)]; if (isFence.has(x + ',' + y)) { isFence.delete(x + ',' + y); fallen.add(x + ',' + y); } }   // 倒掉的幾段
    for (const [x, y] of fence) { if (isFence.has(x + ',' + y)) putFurn(x, y, 1, 1, FURN.GARDEN_FENCE); else if (fallen.has(x + ',' + y)) furn[y * W + x] = FURN.FALLEN_FENCE; }
    // 小工具棚（4×4，整塊都在田裡）、稻草人、木箱
    const spots = [...mask].map(k => k.split(',').map(Number)).sort(() => Math.random() - .5);
    for (const [sx, sy] of spots) {
      let ok = true; for (let j = 0; j < 4 && ok; j++) for (let i = 0; i < 4 && ok; i++) if (!inF(sx + i, sy + j)) ok = false;
      if (!ok) continue;
      building(sx, sy, 4, 4, 'cabin'); addContainer('crate', sx + 1 + rnd(2), sy + 1 + rnd(2));
      for (let y = sy; y < sy + 4; y++) for (let x = sx; x < sx + 4; x++) setZ(x, y, 2);
      break;
    }
    for (let k = ri(1, 2); k > 0; k--) for (const [x, y] of spots) if (get(x, y) === T_G && !furn[y * W + x] && zone[y * W + x] === 9) { furn[y * W + x] = FURN.SCARECROW; spots.splice(spots.findIndex(s => s[0] === x && s[1] === y), 1); break; }   // 稻草人
    for (let k = rnd(3); k > 0; k--) { const [x, y] = spots[rnd(spots.length)]; if (get(x, y) === T_G && !furn[y * W + x]) addContainer('crate', x, y); }
    // 泥土小路：從籬笆的缺口往外，接到最近的馬路（車子壓出來的，第 170 項的輪胎痕畫在上面）
    for (const [gx, gy] of gapsAt) {
      let best = null, bd = 1e9;
      for (let y = Math.max(1, gy - 24); y <= Math.min(H - 2, gy + 24); y++) for (let x = Math.max(1, gx - 24); x <= Math.min(W - 2, gx + 24); x++)
        if (zone[y * W + x] === 0 && get(x, y) === T_G) { const d = Math.hypot(x - gx, y - gy); if (d < bd) { bd = d; best = [x, y]; } }
      if (!best) continue;
      const n = Math.ceil(bd);
      for (let k = 0; k <= n; k++) { const x = Math.round(gx + (best[0] - gx) * k / n), y = Math.round(gy + (best[1] - gy) * k / n); if (zone[y * W + x] === 2 && !inF(x, y)) setZ(x, y, 7); }
      fieldPaths.push([gx * TILE + 8, gy * TILE + 8, best[0] * TILE + 8, best[1] * TILE + 8]);
    }
  };
