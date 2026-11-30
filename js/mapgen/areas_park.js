'use strict';
// ===== 地圖產生：公園、公園入口（第 7 步從 genMap 搬出來，內容沒改）=====
// G＝生成中的地圖（ctx.js 的 newGenCtx 建立）。函式開頭從 G 取出要用的共用變數和小工具，之後的程式和原本一樣。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

  // ---- 小鎮的各種區域 ----
  // 公園（第 143 項）：不對稱、自然的格局——彎彎曲曲的步道從隨機位置的入口連到一兩個小廣場；
  // 噴水池（3×3、圓形）在其中一個廣場上；另一處有不規則的小池塘；樹林一群一群、長椅沿著步道、溜滑梯在一角；有瘋狗
MG.makePark = function (G, x0, y0, w, h) {
  const { W, t, zone, furn, get, set, setZ, putFurn, fountains, addContainer, riotSpots, guard } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) setZ(x, y, (x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1) ? 1 : 3);
    const inside = (x, y) => x > x0 && y > y0 && x < x0 + w - 1 && y < y0 + h - 1;
    const paint = (px, py, r) => { for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) if (inside(x, y) && Math.hypot(x - px, y - py) <= r) setZ(x, y, 4); };
    // 小廣場：一個在左半、一個在右半（上下位置隨機，不會剛好在中間）
    const leftFirst = Math.random() < .5;
    const plazas = [[x0 + 5 + rnd(5), y0 + 4 + rnd(h - 8)], [x0 + w - 6 - rnd(5), y0 + 4 + rnd(h - 8)]];
    if (!leftFirst) plazas.reverse();
    // 彎彎曲曲的步道：二次貝茲曲線，控制點隨機偏開；筆刷半徑 1（約 2 格寬）
    const curve = (ax, ay, bx, by) => {
      const mx = (ax + bx) / 2 + rr(-6, 6), my = (ay + by) / 2 + rr(-6, 6);
      for (let k = 0; k <= 60; k++) { const t = k / 60, u = 1 - t; paint(u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by, 1); }
    };
    // 入口：3 個，在不同的邊上、位置隨機（不在正中間）
    const sides = [0, 1, 2, 3].sort(() => Math.random() - .5).slice(0, 3);
    for (const s of sides) {
      const along = s < 2 ? x0 + 3 + rnd(w - 6) : y0 + 3 + rnd(h - 6);
      const [ex, ey] = s === 0 ? [along, y0 + 1] : s === 1 ? [along, y0 + h - 2] : s === 2 ? [x0 + 1, along] : [x0 + w - 2, along];
      const p = plazas.reduce((a, b) => Math.hypot(a[0] - ex, a[1] - ey) < Math.hypot(b[0] - ex, b[1] - ey) ? a : b);
      curve(ex, ey, p[0], p[1]);
    }
    curve(plazas[0][0], plazas[0][1], plazas[1][0], plazas[1][1]);          // 兩個廣場之間
    paint(plazas[0][0] + .5, plazas[0][1] + .5, 3.2); paint(plazas[1][0] + .5, plazas[1][1] + .5, 2.2);
    // 噴水池在比較大的那個廣場；小池塘在草地上（離步道遠一點）
    const [fx, fy] = plazas[0]; putFurn(fx - 1, fy - 1, 3, 3, FURN.FOUNTAIN); fountains.push({ x: fx * TILE + 8, y: fy * TILE + 8 });
    const grass = (x, y) => zone[y * W + x] === 3 && get(x, y) === T_G;
    for (let k = 0; k < 60; k++) {                           // 池塘：不規則的一塊水（3～4 格寬）
      const px = x0 + 4 + rnd(w - 8), py = y0 + 4 + rnd(h - 8), r = rr(1.8, 2.6);
      let ok = true;
      for (let y = Math.floor(py - r - 1); y <= py + r + 1 && ok; y++) for (let x = Math.floor(px - r - 1); x <= px + r + 1 && ok; x++) if (!grass(x, y)) ok = false;
      if (!ok) continue;
      for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) if (Math.hypot((x - px) * .9, y - py) <= r + rr(-.4, .4)) { set(x, y, T_FURN); furn[y * W + x] = FURN.POND; }
      break;
    }
    for (let k = 0; k < 8; k++) {                            // 樹林、灌木：一群一群（不長在步道上）
      const px = x0 + 2 + rnd(w - 4), py = y0 + 2 + rnd(h - 4), rad = rr(1.2, 2.4);
      for (let y = Math.floor(py - rad); y <= py + rad; y++) for (let x = Math.floor(px - rad); x <= px + rad; x++)
        if (Math.hypot(x - px, y - py) <= rad && grass(x, y) && Math.random() < .8) set(x, y, T_TREE);
    }
    // 長椅：沿著步道擺（步道旁邊的草地上，上面或下面一格就是步道）
    for (let k = 0, n = 0; k < 300 && n < ri(3, 5); k++) {
      const bx = x0 + 2 + rnd(w - 5), by = y0 + 2 + rnd(h - 4);
      if (!grass(bx, by) || !grass(bx + 1, by)) continue;
      if (!(zone[(by + 1) * W + bx] === 4 || zone[(by - 1) * W + bx] === 4)) continue;
      putFurn(bx, by, 2, 1, FURN.BENCH); n++;
    }
    for (let k = 0; k < 2; k++) for (let t = 0; t < 40; t++) {   // 花圃
      const bx = x0 + 2 + rnd(w - 5), by = y0 + 2 + rnd(h - 4);
      if (grass(bx, by) && grass(bx + 1, by) && grass(bx, by + 1) && grass(bx + 1, by + 1)) { putFurn(bx, by, 2, 1, FURN.PLANTER); break; }
    }
    const corners = [[x0 + 2, y0 + 2], [x0 + w - 4, y0 + 2], [x0 + 2, y0 + h - 4], [x0 + w - 4, y0 + h - 4]].sort(() => Math.random() - .5);
    for (const [sx, sy] of corners) if (grass(sx, sy) && grass(sx + 1, sy) && grass(sx, sy + 1) && grass(sx + 1, sy + 1)) { putFurn(sx, sy, 2, 2, FURN.SLIDE); break; }   // 溜滑梯在一角
    for (let i = 0; i < 3; i++) { const x = x0 + 2 + rnd(w - 4), y = y0 + 2 + rnd(h - 4); if (grass(x, y)) addContainer('crate', x, y); }
    for (let i = 0; i < 3; i++) guard('dog', x0 + 1, y0 + 1, w - 2, h - 2, T_G);
    riotSpots.push([x0 + 2, y0 + 2, w - 4, h - 4, T_G]);
  };

  // ---- 第 185 項：公園入口（新的小鎮：公園每一面有路的邊各一個）----
  //   兩根石柱（擋路）中間 3 格的開口、上面一塊拱形名牌（畫在地圖上，不擋路）；開口往裡是一小塊鋪石廣場，接到最近的步道
  //   旁邊：垃圾桶、公園地圖告示牌（擋路）、長椅；入口兩旁的矮花圃、沿著路那一面斷斷續續的矮灌木（不擋路）
MG.parkGates = function (G, x0, y0, w, h, sides) {
  const { W, zone, furn, get, set, setZ, putFurn, parkGatesL, noLamp } = G;   // 用到的共用變數、小工具（見 ctx.js）
    for (const s of sides) {
      const P = (a, d) => s === 's' ? [a, y0 + h - 1 - d] : s === 'n' ? [a, y0 + d] : s === 'w' ? [x0 + d, a] : [x0 + w - 1 - d, a];
      const lo = s === 'n' || s === 's' ? x0 + 5 : y0 + 5, hi = s === 'n' || s === 's' ? x0 + w - 6 : y0 + h - 6, depthMax = (s === 'n' || s === 's' ? h : w) - 4;
      const Z = (a, d) => { const [x, y] = P(a, d); return zone[y * W + x]; };
      // 入口的位置：步道已經碰到這一邊的話，就開在那裡；沒有就在中間附近開一個
      const hits = []; for (let a = lo; a <= hi; a++) if (Z(a, 1) === 4) hits.push(a);
      const mid = (lo + hi) >> 1, ga = hits.length ? hits.reduce((p, q) => Math.abs(p - mid) <= Math.abs(q - mid) ? p : q) : mid + ri(-3, 3);
      const pave = (x, y) => { const v = get(x, y); if (v === T_TREE || v === T_BUSH || v === T_G) { if (v !== T_G) set(x, y, T_G); setZ(x, y, 4); if (furn[y * W + x]) furn[y * W + x] = 0; return true; } return false; };
      for (let d = 0; d <= 3; d++) for (let a = ga - (d ? 2 : 1); a <= ga + (d ? 2 : 1); a++) { if (d === 3 && Math.abs(a - ga) === 2) continue; pave(...P(a, d)); }   // 開口＋小廣場
      for (let d = 4; d < depthMax; d++) {                              // 一路鋪到步道
        if ([-1, 0, 1].some(k => Z(ga + k, d) === 4)) break;
        let stop = false; for (const k of [-1, 0, 1]) { const [x, y] = P(ga + k, d); if (get(x, y) === T_FURN) stop = true; else pave(x, y); }
        if (stop) break;
      }
      for (const k of [-2, 2]) { const [x, y] = P(ga + k, 0); set(x, y, T_FURN); furn[y * W + x] = FURN.PARK_PILLAR; setZ(x, y, 3); }   // 門柱
      parkGatesL.push({ s, a: ga, p0: P(ga - 2, 0), p1: P(ga + 2, 0) });
      // 第 200 項：入口附近不放路燈。① 入口那排＋往外 1 排、入口中心左右各 4 格；② 馬路對面正對入口的地方（往外 2～6 排、左右各 2 格，馬路本身本來就不放）
      const box = (a1, d1, a2, d2) => { const [xa, ya] = P(a1, d1), [xb, yb] = P(a2, d2); noLamp.push([Math.min(xa, xb), Math.min(ya, yb), Math.max(xa, xb), Math.max(ya, yb)]); };
      box(ga - 4, 0, ga + 4, -1); box(ga - 2, -2, ga + 2, -6);
      const grassAt = (x, y) => get(x, y) === T_G && zone[y * W + x] === 3 && !furn[y * W + x];
      const sideK = Math.random() < .5 ? -1 : 1;
      { const [x, y] = P(ga + sideK * 3, 1); if (grassAt(x, y)) { set(x, y, T_FURN); furn[y * W + x] = FURN.TRASH_BIN; } }   // 垃圾桶
      { const [x, y] = P(ga - sideK * 3, 2); if (grassAt(x, y)) { set(x, y, T_FURN); furn[y * W + x] = FURN.PARK_MAP_SIGN; } }   // 公園地圖告示牌
      if (s === 'n' || s === 's') { const [x, y] = P(ga + sideK * 3, 3), [x2] = P(ga + sideK * 4, 3); const xl = Math.min(x, x2); if (grassAt(xl, y) && grassAt(xl + 1, y)) putFurn(xl, y, 2, 1, FURN.BENCH); }   // 長椅
      for (const k of [-4, -3, 3, 4]) { const [x, y] = P(ga + k, 0); if (get(x, y) === T_G && !furn[y * W + x]) furn[y * W + x] = FURN.FLOWER_BED; }   // 入口兩旁的矮花圃
    }
    // 沿著有路的那幾面：斷斷續續的矮灌木（入口前後 5 格不種）
    for (const s of sides) {
      const P = (a) => s === 's' ? [a, y0 + h - 1] : s === 'n' ? [a, y0] : s === 'w' ? [x0, a] : [x0 + w - 1, a];
      const A0 = s === 'n' || s === 's' ? x0 + 1 : y0 + 1, A1 = s === 'n' || s === 's' ? x0 + w - 2 : y0 + h - 2;
      const gs = parkGatesL.filter(gt => gt.s === s).map(gt => gt.a);
      for (let a = A0, on = Math.random() < .5, run = ri(1, 3); a <= A1; a++, run--) {
        if (run <= 0) { on = !on; run = on ? ri(2, 4) : ri(1, 3); }
        if (!on || gs.some(g0 => Math.abs(a - g0) <= 5)) continue;
        const [x, y] = P(a); if (get(x, y) === T_G && !furn[y * W + x] && zone[y * W + x] !== 4) furn[y * W + x] = FURN.HEDGE;
      }
    }
  };
