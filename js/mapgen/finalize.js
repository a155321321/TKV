'use strict';
// ===== 地圖產生：大樹清單、最後的可達性檢查（第 7 步從 genMap 的主流程搬出來，內容沒改）=====
// 每一段的開頭從 G（生成中的地圖）取出要用的變數；這一段新產生、後面步驟會用到的，在結尾放回 G。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

MG.collectTrees = function (G) {
  const { H, W, buildings, get, set } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // 大樹清單（樹冠要每一幀畫在角色上面）；樹冠會蓋到建築的就改成灌木（樹冠不能蓋到屋頂上）
  const trees = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (get(x, y) === T_TREE) {
    // 第 197 項：樹冠實際畫出來的範圍（含深色外框）是左右各 2 格、往上 3 格（最上面那格只佔 4 像素）
    // 以前只檢查左右各 1 格、往上 2 格 → 房子在樹的上方 3 格或斜上方時，樹冠被屋頂蓋掉一截
    // 第 208 項：以前上面 3 格的樹也改成灌木（樹冠會伸出地圖外、外面是黑的）；現在地圖外有景色了，邊緣的樹林照樣是大樹
    const hitB = buildings.some(b => x + 2 >= b.x && x - 2 < b.x + b.w && y >= b.y && y - 3 < b.y + b.h);
    if (hitB) set(x, y, T_BUSH); else trees.push({ x, y, v: rnd(4) });
  }

  Object.assign(G, { trees });   // 後面的步驟會用到
};

MG.finalCheck = function (G) {
  const { H, W, basements, bigCars, buildings, cars, containers, doors, furn, get, nearDoor, sTile, set, t, trees, zone } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 第 153 項：最後檢查——每棟建築至少一個門走得到、每個箱子都拿得到 ----
  const reachMap = () => {                                    // 從出生點走得到的格子（1＝走得到）
    const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + c, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || solidMove(t[i])) continue; seen[i] = 1; q.push([nx, ny]); } }
    return seen;
  };
  const clearTile = (x, y) => {                               // 把門外擋路的東西拿掉（車子整台、灌木、樹、一般家具；拒馬留給 carvePath 拆）
    const v = get(x, y), i = y * W + x;
    if (v === T_CAR) { const k = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x)); if (k >= 0) { set(cars[k].x, y, T_G); set(cars[k].x + 1, y, T_G); cars.splice(k, 1); } }
    else if (v === T_BIG) { const k = bigCars.findIndex(c => c.vert ? c.x === x && y >= c.y && y < c.y + c.len : c.y === y && x >= c.x && x < c.x + c.len); if (k >= 0) { const c = bigCars[k]; for (let j = 0; j < c.len; j++) set(c.vert ? c.x : c.x + j, c.vert ? c.y + j : c.y, T_G); bigCars.splice(k, 1); } }
    else if (v === T_BUSH || v === T_TREE) { set(x, y, T_G); const k = trees.findIndex(tr => tr.x === x && tr.y === y); if (k >= 0) trees.splice(k, 1); }
    else if (v === T_FURN && !isBarrier(t, furn, i) && zone[i] !== 3) { set(x, y, T_G); furn[i] = 0; }
  };
  let seen = reachMap();
  const inB = (b, x, y) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  for (const b of buildings) {
    const bd = [...doors].map(s => s.split(',').map(Number)).filter(([x, y]) => inB(b, x, y) && (x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1));
    if (!bd.length || bd.some(([x, y]) => seen[y * W + x])) continue;
    for (const [x, y] of bd) {                                // 門外 1～2 格：拿掉擋住的車子、灌木、家具
      const ox = x === b.x ? -1 : x === b.x + b.w - 1 ? 1 : 0, oy = y === b.y ? -1 : y === b.y + b.h - 1 ? 1 : 0;
      for (const k of [1, 2]) clearTile(x + ox * k, y + oy * k);
    }
    seen = reachMap();
    if (!bd.some(([x, y]) => seen[y * W + x])) { carvePath(t, W, H, sTile, bd[0], furn); seen = reachMap(); }   // 還是不行：砍樹、拆拒馬開一條路
  }
  // 箱子：走不到的就先開路；還是不行就搬到同一棟建築裡（或附近）走得到的空格
  const takenC = (x, y, list) => list.some(c => c.tx === x && c.ty === y);
  const moveC = (c, x, y) => { c.tx = x; c.ty = y; c.x = x * TILE + 8; c.y = y * TILE + 9; };
  for (const c of containers) {
    if (seen[c.ty * W + c.tx]) continue;
    carvePath(t, W, H, sTile, [c.tx, c.ty], furn); seen = reachMap();
    if (seen[c.ty * W + c.tx]) continue;
    const b = buildings.find(b => inB(b, c.tx, c.ty));
    if (b) {                                                  // 屋子裡被家具堵住（例如家具剛好擋在內牆的門口）：從箱子往外找，搬開擋路的家具
      const prev = new Map([[c.tx + ',' + c.ty, null]]), q = [[c.tx, c.ty]]; let hit = null;
      while (q.length && !hit) {
        const [x, y] = q.shift();
        for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + a, ny = y + d, k = nx + ',' + ny, v = get(nx, ny);
          if (prev.has(k) || !inB(b, nx, ny) || !(v === T_FLOOR || v === T_FURN || v === T_STAIR)) continue;
          prev.set(k, x + ',' + y);
          if (seen[ny * W + nx]) { hit = k; break; }
          q.push([nx, ny]);
        }
      }
      for (let k = hit; k; k = prev.get(k)) { const [x, y] = k.split(',').map(Number); if (get(x, y) === T_FURN) { set(x, y, T_FLOOR); furn[y * W + x] = 0; } }
      if (hit) { seen = reachMap(); if (seen[c.ty * W + c.tx]) continue; }
    }
    let best = null, bd = 1e9;
    for (let y = c.ty - 12; y <= c.ty + 12; y++) for (let x = c.tx - 12; x <= c.tx + 12; x++) {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || !seen[y * W + x] || nearDoor(x, y) || takenC(x, y, containers)) continue;
      if (b ? !(inB(b, x, y) && get(x, y) === T_FLOOR) : get(x, y) !== T_G) continue;
      const d = Math.abs(x - c.tx) + Math.abs(y - c.ty); if (d < bd) { bd = d; best = [x, y]; }
    }
    if (best) moveC(c, ...best);
  }
  // 二樓的箱子：從樓梯走得到才算數，走不到的搬到走得到的空地板
  for (const b of [...buildings.filter(b => b.up), ...basements]) {        // 地下室（第 157 項）也一樣檢查；鎖住的牢門（56）可以撬開，算走得過去
    const up = b.up, U = (x, y) => (y - b.y) * b.w + x - b.x, s2 = new Uint8Array(b.w * b.h), q = [];
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (up.t[U(x, y)] === T_STAIR) { s2[U(x, y)] = 1; q.push([x, y]); }
    while (q.length) { const [x, y] = q.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + c; if (!inB(b, nx, ny) || s2[U(nx, ny)] || (solidMove(up.t[U(nx, ny)]) && up.furn[U(nx, ny)] !== FURN.CELL_DOOR_LOCKED)) continue; s2[U(nx, ny)] = 1; q.push([nx, ny]); } }
    const { c0, r0 } = up.well;
    for (const c of up.containers) {
      if (s2[U(c.tx, c.ty)]) continue;
      let best = null, bd = 1e9;
      for (let y = b.y + 1; y < b.y + b.h - 1; y++) for (let x = b.x + 1; x < b.x + b.w - 1; x++) {
        if (!s2[U(x, y)] || up.t[U(x, y)] !== T_FLOOR || (x >= c0 - 1 && x <= c0 + 5 && y >= r0 - 1 && y <= r0 + 5) || takenC(x, y, up.containers)) continue;
        const d = Math.abs(x - c.tx) + Math.abs(y - c.ty); if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) moveC(c, ...best);
    }
  }
};
