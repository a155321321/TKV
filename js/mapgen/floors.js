'use strict';
// ===== 地圖產生：窗戶、二樓、地下室（第 7 步從 genMap 的主流程搬出來，內容沒改）=====
// 每一段的開頭從 G（生成中的地圖）取出要用的變數；這一段新產生、後面步驟會用到的，在結尾放回 G。
// 縮排保留原本在 genMap 裡的樣子（方便和舊版比對）。

MG.addWindows = function (G) {
  const { buildings, doors, get, set } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 一樓的窗戶：約一半的建築外牆有窗（兩格並排）；擋路，但不擋視線、不擋子彈；不會開在門口旁邊 ----
  for (const b of buildings) {
    if (b.type === 'cabin' || b.type === 'warehouse' || Math.random() < .5) continue;   // 倉庫：窗戶在很高的地方，外牆不開一般的窗（第 158 項）
    const nearDoorWall = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (doors.has((x + dx) + ',' + (y + dy))) return true; return false; };
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const top = y === b.y, bot = y === b.y + b.h - 1, lft = x === b.x, rgt = x === b.x + b.w - 1;
      if (!(top || bot || lft || rgt) || ((top || bot) && (lft || rgt))) continue;   // 只看外牆、不含轉角
      const along = top || bot ? x - b.x : y - b.y;
      if (!(along % 4 === 1 || along % 4 === 2) || get(x, y) !== T_WALL || nearDoorWall(x, y)) continue;
      const ix = x + (lft ? 1 : rgt ? -1 : 0), iy = y + (top ? 1 : bot ? -1 : 0);
      if (get(ix, iy) === T_WALL) continue;                  // 內牆接在這裡的不開窗
      set(x, y, T_WIN);
    }
  }
};

MG.addUpperFloors = function (G) {
  const { W, basements, buildings, containers, doors, furn, get, guards, nearDoor, set, t } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  // ---- 二樓：超市、辦公室一定有；室內夠大的民房（8×6 格以上）6 成機率有 ----
  // 樓梯是 U 字型、2 格寬，走上去就會換樓層（不用按鍵）。樓梯間佔 5 格寬 × 4 格深，前面還要留 1 排走道：
  //   第 r0 排        ：轉身的平台（5 格寬，兩層都走得到）
  //   第 r0+1～r0+3 排：左邊 2 格＝第一段（一樓走上來）｜中間 1 格隔牆｜右邊 2 格＝第二段（從二樓走下來）
  //   第 r0+4 排      ：一樓從左邊進樓梯、二樓從右邊出樓梯
  // 一樓：第二段那裡是樓梯的底部（走不進去）；二樓：第一段那裡是樓梯井（有欄杆，看得穿、走不過去）
  // 走在平台上：站在左邊兩格＝一樓、右邊兩格＝二樓
  // 放了樓梯間之後，這棟建築還走得通嗎？（第 103 項）
  // 從一個門出發走一樓（樓梯間照放好之後的樣子算，扶手的三條邊也算障礙），所有門、所有走得到的地板都要走得到
  // 從第一個門出發，一樓走得到哪些格子（w：樓梯間的位置；null＝還沒放樓梯間）
  function reachIn(b, w) {
    const inW = (x, y) => w && x >= w.c0 && x <= w.c0 + 4 && y >= w.r0 && y <= w.r0 + 4;
    const walk = (x, y) => {
      if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) return false;
      if (inW(x, y)) return !(y >= w.r0 + 1 && y <= w.r0 + 3 && x >= w.c0 + 2);   // 中間隔牆、第二段的底部走不過去；平台、第一段、前面走道可以
      return !solidMove(get(x, y));
    };
    const railBlocks = (x, y, nx, ny) => {                   // 兩格之間有沒有扶手（樓梯間只能從下面那排上下進出）
      if (!w) return false;
      const inside = (a, c) => a >= w.c0 && a <= w.c0 + 4 && c >= w.r0 && c <= w.r0 + 3;
      if (inside(x, y) === inside(nx, ny)) return false;
      return !(Math.max(y, ny) === w.r0 + 4 && x === nx);
    };
    const ds = [...doors].map(s => s.split(',').map(Number)).filter(([x, y]) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    const seen = new Set(); if (!ds.length) return { seen, ds, walk };
    // 第 244 項：從這棟的每一個門出發一起算（以前只從第一個門算：那個門剛好被擋住時，檢查形同沒做，樓梯間會把整區房間關起來）
    const q = []; for (const d of ds) { seen.add(d.join()); q.push(d); }
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (seen.has(k) || !walk(nx, ny) || railBlocks(x, y, nx, ny)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return { seen, ds, walk };
  }
  // 放樓梯間之前走得到的地方，放了之後還是要走得到；所有門也都要互通
  function wellOK(b, c0, r0) {
    const before = reachIn(b, null).seen, A = reachIn(b, { c0, r0 });
    for (const k of before) {                                // （門也在裡面：原本互通的門，放了之後也要互通）
      const [x, y] = k.split(',').map(Number);
      if (x >= c0 && x <= c0 + 4 && y >= r0 && y <= r0 + 4) continue;   // 樓梯間本身不算
      if (!A.seen.has(k)) return false;
    }
    return true;
  }
  for (const b of buildings) {
    const iw = b.w - 2, ih = b.h - 2;
    if (b.passage) continue;                                  // 封鎖線要穿過的那一棟：不蓋二樓
    if (!(b.type === 'market' || b.type === 'office' || b.type === 'police' || (b.type === 'house' && iw >= 8 && ih >= 6 && Math.random() < .6))) continue;
    const clearWell = ({ c0, r0 }) => {                       // 把 5×5 的樓梯間範圍清空（家具、內牆、箱子、守衛）
      for (let y = r0; y <= r0 + 4; y++) for (let x = c0; x <= c0 + 4; x++) {
        if (get(x, y) === T_FURN || get(x, y) === T_WALL) { set(x, y, T_FLOOR); furn[y * W + x] = 0; }
        for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1);
        for (let i = guards.length - 1; i >= 0; i--) if (Math.floor(guards[i].x / TILE) === x && Math.floor(guards[i].y / TILE) === y) guards.splice(i, 1);
      }
    };
    if (b.type === 'police') { clearWell(b.wellSpots[0]); clearWell(b.wellSpots[1]); }   // 警察局：兩個樓梯間的位置在 makePolice 裡留好了
    // 找一塊 5×5 全是空地板的地方（不靠門口、沒有箱子、家具、守衛），放樓梯間
    const ok = (x, y) => get(x, y) === T_FLOOR && !nearDoor(x, y) && !containers.some(c => c.tx === x && c.ty === y) && !guards.some(g => Math.floor(g.x / TILE) === x && Math.floor(g.y / TILE) === y);
    let well = b.type === 'police' ? b.wellSpots[0] : null;
    for (let r0 = b.y + 1; r0 + 4 <= b.y + b.h - 2 && !well; r0++) for (let c0 = b.x + 1; c0 + 4 <= b.x + b.w - 2 && !well; c0++) {
      let all = true;
      for (let y = r0; y <= r0 + 4 && all; y++) for (let x = c0; x <= c0 + 4 && all; x++) if (!ok(x, y)) all = false;
      if (all && wellOK(b, c0, r0)) well = { c0, r0 };
    }
    // 超市、辦公室裡面擺滿貨架、辦公桌、內牆，常常找不到空的 5×5 → 靠上牆清出一塊來放樓梯間
    // （選旁邊沒有門的位置：不然從門口一走進來就站在平台上）
    if (!well && (b.type === 'market' || b.type === 'office')) {
      const r0 = b.y + 1;
      const doorNear = c0 => [...doors].some(s => { const [x, y] = s.split(',').map(Number); return x >= c0 - 1 && x <= c0 + 5 && y >= r0 - 1 && y <= r0 + 5; });
      const cands = [];
      for (let c0 = b.x + 1; c0 + 4 <= b.x + b.w - 2; c0++) if (!doorNear(c0) && wellOK(b, c0, r0)) cands.push(c0);   // 放了之後門還要互通
      if (cands.length) {
        const c0 = cands[rnd(cands.length)];
        for (let y = r0; y <= r0 + 4; y++) for (let x = c0; x <= c0 + 4; x++) {
          if (get(x, y) === T_FURN || get(x, y) === T_WALL) { set(x, y, T_FLOOR); furn[y * W + x] = 0; }   // 家具、內牆拿掉
          for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1);
          for (let i = guards.length - 1; i >= 0; i--) if (Math.floor(guards[i].x / TILE) === x && Math.floor(guards[i].y / TILE) === y) guards.splice(i, 1);
        }
        well = { c0, r0 };
      }
    }
    if (!well) continue;                                      // 放不下樓梯間 → 不蓋二樓（避免交戰空間太擠）
    const { c0, r0 } = well;
    const up = { t: new Uint8Array(b.w * b.h), furn: new Uint8Array(b.w * b.h), well, containers: [], guards: [] };
    const U = (x, y) => (y - b.y) * b.w + x - b.x;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      const edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
      const corner = (x === b.x || x === b.x + b.w - 1) && (y === b.y || y === b.y + b.h - 1);
      const along = (y === b.y || y === b.y + b.h - 1) ? x - b.x : y - b.y;
      up.t[U(x, y)] = !edge ? T_FLOOR : !corner && (along % 4 === 1 || along % 4 === 2) ? T_WIN : T_WALL;   // 外牆：窗戶兩格並排（牆、窗、窗、牆…）
    }
    for (let x = c0; x <= c0 + 4; x++) {                     // 平台：兩層都是樓梯
      set(x, r0, T_STAIR); furn[r0 * W + x] = FURN.STAIR_LANDING;
      up.t[U(x, r0)] = T_STAIR; up.furn[U(x, r0)] = FURN.STAIR_LANDING;
    }
    for (let y = r0 + 1; y <= r0 + 3; y++) {
      for (const x of [c0, c0 + 1]) {                        // 第一段：一樓走得上去；二樓是實心的牆＋天花板（不會看起來像洞、踩空）
        set(x, y, T_STAIR); furn[y * W + x] = FURN.STAIR_UP;
        up.t[U(x, y)] = T_WALL; up.furn[U(x, y)] = FURN.STAIR_WALL_1;
      }
      set(c0 + 2, y, T_WALL); up.t[U(c0 + 2, y)] = T_WALL;   // 中間的隔牆（兩層都是牆：擋子彈、擋視線）
      for (const x of [c0 + 3, c0 + 4]) {                    // 第二段：一樓是牆（粉刷的室內牆，擋視線）；二樓走得下來
        set(x, y, T_WALL); furn[y * W + x] = FURN.STAIR_WALL_2;
        up.t[U(x, y)] = T_STAIR; up.furn[U(x, y)] = FURN.STAIR_DOWN;
      }
    }
    const inWell = (x, y) => x >= c0 - 1 && x <= c0 + 5 && y >= r0 - 1 && y <= r0 + 5;
    const free = (x, y) => up.t[U(x, y)] === T_FLOOR && !inWell(x, y) && !up.containers.some(c => c.tx === x && c.ty === y);
    const rndFree = () => { for (let k = 0; k < 60; k++) { const x = b.x + 1 + rnd(b.w - 2), y = b.y + 1 + rnd(b.h - 2); if (free(x, y)) return [x, y]; } return null; };
    // 家具：辦公室＝辦公桌；超市二樓（倉庫）＝貨架；民房二樓＝床
    const fk = b.type === 'office' ? FURN.DESK : b.type === 'market' ? FURN.SHELF : b.type === 'police' ? FURN.BUNK : FURN.BED;   // 警察局 2F 宿舍：上下鋪（第 157 項）
    for (let k = 0; k < (b.type === 'house' ? 1 : b.type === 'office' || b.type === 'police' ? 6 : 4); k++) {   // 辦公室變兩倍大（第 159 項）：辦公桌也變兩倍
      const p = rndFree(); if (!p || !free(p[0] + 1, p[1])) continue;
      for (const dx of [0, 1]) { up.t[U(p[0] + dx, p[1])] = T_FURN; up.furn[U(p[0] + dx, p[1])] = fk; }
    }
    // 比較好的物資
    const loot = b.type === 'office' ? ['safe', 'safe', 'filing', 'filing', 'filing', 'desk'] : b.type === 'market' ? ['milcrate', 'crate', 'crate']
               : b.type === 'police' ? ['locker', 'locker', 'locker', 'locker', 'locker', 'cabinet'] : ['cabinet', 'cabinet'];
    for (const kind of loot) {
      const p = rndFree(); if (p) up.containers.push({ kind, name: CONTAINER_NAME[kind], tx: p[0], ty: p[1], x: p[0] * TILE + 8, y: p[1] * TILE + 9, items: rollLoot(kind), found: 0, revealT: 0, opened: false });
    }
    for (let k = b.type === 'house' ? 1 : b.type === 'office' ? ri(2, 3) : ri(1, 2); k > 0; k--) { const p = rndFree(); if (p) up.guards.push({ type: 'raider', x: p[0] * TILE + 8, y: p[1] * TILE + 8 }); }
    b.up = up;
    if (b.type === 'police') makeBasement(b, b.wellSpots[1]);
  }
  // ---- 第 157 項：警察局的地下室拘留室（和二樓一樣是「另一層」，只是往下走）----
  //   一樓：第一段樓梯往下走（越往北越暗）、旁邊那段是往下看的樓梯井；地下室：第二段樓梯走下來 → 一條走廊
  //   走廊北邊：偵訊室、值班室、儲藏室（證物箱）；走廊南邊：一排拘留室（鐵欄杆隔開；牢門大多開著，少數鎖住要撬開）
  function makeBasement(b, { c0, r0 }) {
    const bw = b.w, bh = b.h, U = (x, y) => (y - b.y) * bw + x - b.x;
    const bs = { x: b.x, y: b.y, w: bw, h: bh, type: 'police', basement: true, host: b, lights: [],
                 up: { t: new Uint8Array(bw * bh).fill(T_WALL), furn: new Uint8Array(bw * bh), well: { c0, r0 }, containers: [], guards: [] } };
    const S = (x, y, v, f = 0) => { bs.up.t[U(x, y)] = v; bs.up.furn[U(x, y)] = f; };
    const cont = (kind, x, y) => bs.up.containers.push({ kind, name: CONTAINER_NAME[kind], tx: x, ty: y, x: x * TILE + 8, y: y * TILE + 9, items: rollLoot(kind), found: 0, revealT: 0, opened: false });
    const grd = (type, x, y) => bs.up.guards.push({ type, x: x * TILE + 8, y: y * TILE + 8 });
    const light = (x, y, p = .5) => { const r = Math.random(); bs.lights.push({ x: x * TILE + 8, y: y * TILE + 8, mode: r < p ? 'on' : r < p + .25 ? 'flicker' : 'off', seed: Math.random() * 100 }); };
    // 樓梯間：一樓那邊
    for (let x = c0; x <= c0 + 4; x++) { set(x, r0, T_STAIR); furn[r0 * W + x] = FURN.STAIR_LANDING; S(x, r0, T_STAIR, FURN.STAIR_LANDING); }
    for (let y = r0 + 1; y <= r0 + 3; y++) {
      for (const x of [c0, c0 + 1]) { set(x, y, T_STAIR); furn[y * W + x] = FURN.STAIR_TO_B1; S(x, y, T_WALL, FURN.STAIR_WALL_1); }   // 一樓：往下走的第一段；地下室：室內牆（第 167 項）
      set(c0 + 2, y, T_WALL); furn[y * W + c0 + 2] = 0;
      for (const x of [c0 + 3, c0 + 4]) { set(x, y, T_WALL); furn[y * W + x] = FURN.STAIR_B1_WALL; S(x, y, T_STAIR, FURN.STAIR_DOWN); }   // 一樓：往下看的樓梯井；地下室：走得下來
    }
    const ix = b.x + 1, iy = b.y + 1, iw = bw - 2, ih = bh - 2;
    const barsRow = Math.max(iy + 6, iy + ih - 3);
    for (let y = iy + 5; y < barsRow; y++) for (let x = ix; x < ix + iw; x++) S(x, y, T_FLOOR);   // 走廊
    S(c0 + 3, r0 + 4, T_FLOOR); S(c0 + 4, r0 + 4, T_FLOOR);                   // 樓梯口
    for (let x = ix + 2; x < ix + iw - 1; x += 5) light(x, iy + 5);
    // 北邊的房間：左邊＝偵訊室（＋值班室）、右邊＝儲藏室
    const room = (x0, x1, doorX) => { for (let y = iy; y <= iy + 3; y++) for (let x = x0; x <= x1; x++) S(x, y, T_FLOOR); S(doorX, iy + 4, T_FLOOR); light((x0 + x1) >> 1, iy + 1, .4); };
    const lx1 = c0 - 2;
    if (lx1 - ix >= 8) {
      room(ix, ix + 4, ix + 2); S(ix + 1, iy + 1, T_FURN, FURN.LONG_TABLE); S(ix + 2, iy + 1, T_FURN, FURN.LONG_TABLE); S(ix + 1, iy + 2, T_FURN, FURN.CHAIR); S(ix + 2, iy, T_FURN, FURN.CHAIR);   // 偵訊室：桌子、兩張椅子
      cont('filing', ix + 4, iy);
      room(ix + 6, lx1, ix + 7); S(ix + 7, iy, T_FURN, FURN.DESK); S(ix + 8, iy, T_FURN, FURN.DESK); cont('desk', ix + 7 + rnd(2), iy + 1);   // 值班室
    } else if (lx1 - ix >= 2) { room(ix, lx1, ix + 1); S(ix + 1, iy + 1, T_FURN, FURN.LONG_TABLE); cont('filing', lx1, iy); }
    const rx0 = c0 + 6;
    if (ix + iw - 1 - rx0 >= 2) {                                                // 儲藏室：鐵架子＋證物箱
      room(rx0, ix + iw - 1, rx0 + 1);
      for (let x = rx0; x <= ix + iw - 1; x++) if (x !== rx0 + 1) S(x, iy, T_FURN, FURN.SHELF);
      for (let k = ri(2, 3); k > 0; k--) { const x = rx0 + rnd(ix + iw - rx0), y = iy + 1 + rnd(2); if (bs.up.t[U(x, y)] === T_FLOOR && !bs.up.containers.some(c => c.tx === x && c.ty === y)) cont('evidence', x, y); }
    }
    // 南邊：一排拘留室（每間 3 格寬，中間用牆隔開）；鐵欄杆那一排的中間是牢門
    bs.cells = [ix, barsRow, ix + iw - 1, iy + ih - 1];                       // 第 221 項：拘留室那一排的範圍（含鐵欄杆前面那排；「探索警察局」任務用）
    for (let cx = ix; cx + 2 <= ix + iw - 1; cx += 4) {
      for (let y = barsRow + 1; y <= iy + ih - 1; y++) for (let x = cx; x <= cx + 2; x++) S(x, y, T_FLOOR);
      for (let x = cx; x <= cx + 2; x++) S(x, barsRow, T_WIN, FURN.CELL_BARS);              // 鐵欄杆（擋人，不擋視線、不擋子彈）
      const locked = Math.random() < .25;
      S(cx + 1, barsRow, locked ? T_WIN : T_FLOOR, locked ? FURN.CELL_DOOR_LOCKED : FURN.CELL_DOOR_OPEN);          // 牢門：鎖住（要撬開）／開著
      S(cx, iy + ih - 1, T_FURN, FURN.CELL_BED);                                          // 床板
      if (Math.random() < (locked ? .7 : .3)) cont(Math.random() < .5 ? 'evidence' : 'locker', cx + 2, iy + ih - 1);
      if (locked && Math.random() < .6) grd('spitlow', cx + 1, barsRow + 1);    // 被關在裡面的小吐彈凝膠（會隔著欄杆吐彈）
    }
    for (let k = ri(1, 2); k > 0; k--) grd('spitlow', ix + 2 + rnd(iw - 4), iy + 5);
    if (Math.random() < .5) grd('raider', ix + 2 + rnd(iw - 4), barsRow - 1);
    basements.push(bs);
  }

};
