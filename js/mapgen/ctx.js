'use strict';
// ===== 生成中的地圖（第 7 步）=====
// newGenCtx(mapId) 建立一張空地圖和所有共用的小工具（原本寫在 genMap 最前面，內容沒改），全部放在一個物件 G 裡。
// 各種建築、區域的產生函式（MG.xxx，在 js/mapgen/ 的其他檔案）都接收 G；G 上也放了它們的「已經綁好 G」的版本，
// 所以在這些函式裡面可以直接寫 makeMarket(...)，不用自己傳 G。
function newGenCtx(mapId) {
  const theme = MAPS[mapId].theme;
  // 小鎮：10 欄 × 5 列的街區（每個街區 12 格＋馬路 2 格 → 寬 10×14+4 = 144 格，比原本 7 欄寬 41%）
  const COLS = 8;
  // 地圖是正方形：小鎮 8 欄 × 9 列街區（116×116 格）；林場 104×104 格
  const ROWS = 9;
  // 第 147 項：馬路 3 格寬（原本 2 格）。街區 12×10 格不變 → 每一欄 12＋3＝15 格、每一列 10＋3＝13 格，地圖變成 124×124
  // 第 220 項：新的小鎮形狀不是正方形（外面一圈是森林）→ 地圖放大到 144×144，小鎮本身的面積和以前差不多
  const W = theme === 'town' ? (ORGANIC ? 144 : COLS * ROAD_PX + 4) : 104, H = theme === 'town' ? W : 104, t = new Uint8Array(W * H);
  // 額外的地圖資料（畫圖用）：
  // zone 地面種類：0 馬路／野外、1 人行道、2 院子／空地、3 公園草地、4 公園步道、5 停車場、6 加油站水泥地、7 工地泥土
  // fst 室內地板：0 木地板、1 超市磁磚、2 辦公室地毯（255 = 不是室內）
  // furn 家具種類：1 貨架、2 收銀台、3 辦公桌、4 床、5 流理台、6 噴水池、7 長椅、8 溜滑梯、9 加油機、10 建材堆
  const zone = new Uint8Array(W * H), fst = new Uint8Array(W * H).fill(255), furn = new Uint8Array(W * H);
  const lamps = [], guards = [];   // 路燈、固定守衛
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? T_WALL : t[y * W + x];
  const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) t[y * W + x] = v; };
  const setZ = (x, y, z) => { if (x >= 0 && y >= 0 && x < W && y < H) zone[y * W + x] = z; };
  const putFurn = (x, y, w, h, kind) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { set(x + i, y + j, T_FURN); furn[(y + j) * W + x + i] = kind; } };
  for (let x = 0; x < W; x++) { t[x] = T_WALL; t[(H - 1) * W + x] = T_WALL; }   // 外圍的牆
  for (let y = 0; y < H; y++) { t[y * W] = T_WALL; t[y * W + W - 1] = T_WALL; }
  const rooms = [], containers = [], buildings = [], doors = new Set();   // doors：門的格子（"x,y"）
  // 廢棄車：每台佔橫的 2 格。記住每台從哪一格開始、車頭朝哪邊、什麼顏色 → 並排停也畫得出一台一台
  const cars = [];
  // smoke：大約 15% 的車引擎蓋冒濃煙（只是外觀：沒有傷害、不會爆炸、不擋視線）
  const putCar = (x, y, dir) => { set(x, y, T_CAR); set(x + 1, y, T_CAR); cars.push({ x, y, dir: dir || (Math.random() < .5 ? 1 : -1), col: rnd(5), smoke: Math.random() < .15 }); };   // dir：車頭朝右(1)／左(-1)
  const parkLots = [];                                       // 大停車場（畫停車格、箭頭用）
  const fountains = [];                                      // 公園的噴水池（每一幀畫水花用）
  const bigCars = [], tracks = [];                           // 公車、貨車、倉庫的大貨櫃（第 141、158 項）；停在草地上的車留下的車痕
  const noBarrier = [];                                      // 封鎖線不要排進去的範圍 [x0, y0, x1, y1]（倉庫的貨場）
  const noVeh = new Set(), gapTracks = [], gapCore = new Set(), barLines = [], uturns = [], parkGatesL = [];   // uturns：第 184 項檢查站前的迴轉輪胎痕；parkGatesL：第 185 項公園入口（畫拱門用）   // barLines：第 182 項第三批，新路網每道封鎖線經過的格子
  const tapeLv = new Uint8Array(W * H), arrowDir = new Uint8Array(W * H), workLights = [];
  const roadLines = [];                                      // 第 182 項第二批：新路網每條路的中心線（像素座標的一串點、寬度）——畫黃線、斑馬線、輪胎痕用
  const fieldPaths = [];                                   // 第 175 項：菜園籬笆缺口 → 最近的馬路的泥土小路（畫輪胎痕用）   // 第 173 項：警示帶的密度、噴漆箭頭的方向、檢查哨的照明燈  // gapCore：缺口本身的格子（一定要空著）                 // 第 170 項：封鎖線缺口附近不能放車的格子（"x,y"）；缺口的位置（畫輪胎痕用）
  const noLamp = [];                                       // 不放路燈的範圍（倉庫、警察局；外圍四個角除外）
  const yards = [];                                          // 要畫水泥破損的範圍（倉庫貨場，第 160 項）
  const policeArea = [];                                     // 警察局範圍：跳跳凝膠、晶盾獸、巨型晶殼獸不會出現在這裡
  const basements = [];                                    // 地下室（警察局的拘留室，第 157 項）：和二樓一樣是「另一層」，只是往下走

  // 蓋一棟建築：外圈是牆、裡面是地板，開門。type 決定屋頂顏色、地板、招牌
  function building(bx, by, bw, bh, type = 'house') {
    const ROOF = { house: ['#7a3430', '#4e5e3a', '#5e4a66', '#6a4a3a'], market: ['#2e5a7a'], office: ['#55595f'], cabin: ['#5a4432'], shop: ['#8a3a2a'], warehouse: ['#5e666c', '#6a5e52'], police: ['#3a4a66'] }[type];
    buildings.push({ x: bx, y: by, w: bw, h: bh, col: ROOF[rnd(ROOF.length)], alpha: 1, type, label: { market: '超市', office: '辦公室', shop: '加油站', warehouse: '倉庫', police: '警察局' }[type] });
    const fs = type === 'market' || type === 'shop' ? 1 : type === 'office' ? 2 : type === 'warehouse' ? 3 : type === 'police' ? 4 : 0;   // 3：倉庫的水泥地（第 158 項）、4：警察局的地磚（第 157 項）
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
      set(x, y, edge ? T_WALL : T_FLOOR); fst[y * W + x] = fs;
    }
    const door = (x, y, ox, oy) => { set(x, y, T_FLOOR); doors.add(x + ',' + y); if (get(x + ox, y + oy) !== T_FLOOR) set(x + ox, y + oy, T_G); };
    if (type === 'market') { for (const dx of [3, 4, bw - 5, bw - 4]) door(bx + dx, by + bh - 1, 0, 1); }   // 超市：正門開在下面
    else if (type === 'warehouse' || type === 'police') { }     // 倉庫、警察局：門在 makeWarehouse／makePolice 裡另外開
    else {
      // 一般建築：隨機兩面牆各開一個門；加油站的商店：只有一個門，開在面向加油機的下方
      // 第 153 項：民房大多只有一個門（約 75%），少數兩個門；辦公室、小木屋維持兩個門
      const nDoor = type === 'house' && Math.random() < .75 ? 1 : 2;
      const sides = type === 'shop' ? [1] : [0, 1, 2, 3].sort(() => Math.random() - .5).slice(0, nDoor);
      for (const s of sides) {
        if (s < 2) { const x = bx + 1 + rnd(bw - 3), y = s === 0 ? by : by + bh - 1, oy = s === 0 ? -1 : 1; for (const dx of [0, 1]) door(x + dx, y, 0, oy); }
        else { const y = by + 1 + rnd(bh - 3), x = s === 2 ? bx : bx + bw - 1, ox = s === 2 ? -1 : 1; for (const dy of [0, 1]) door(x, y + dy, ox, 0); }
      }
    }
    if (type === 'house' || type === 'cabin') rooms.push({ x: bx + 1, y: by + 1, w: bw - 2, h: bh - 2 });
  }
  const nearDoor = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => doors.has((x + dx) + ',' + (y + dy)));
  const canFurn = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (get(x + i, y + j) !== T_FLOOR || nearDoor(x + i, y + j)) return false; return true; };
  const areaIs = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (get(i, j) !== v) return false; return true; };
  function addContainer(kind, tx, ty) {
    if (containers.some(c => c.tx === tx && c.ty === ty)) return;
    containers.push({ kind, name: CONTAINER_NAME[kind], tx, ty, x: tx * TILE + 8, y: ty * TILE + 9, items: rollLoot(kind), found: 0, revealT: 0, opened: false });
  }
  // 鎮暴警察＋軍用物資箱可以放的地方：[x0, y0, w, h, 地面種類]（超市、辦公室、公園、小木屋）
  const riotSpots = [];
  function placeRiot([x0, y0, w, h, ok]) {
    for (let k = 0; k < 80; k++) {
      const x = x0 + rnd(w), y = y0 + rnd(h);
      if (get(x, y) !== ok || nearDoor(x, y) || containers.some(c => c.tx === x && c.ty === y)) continue;
      addContainer('milcrate', x, y);
      for (let j = 0; j < 30; j++) {                        // 鎮暴警察站在箱子旁邊 1～2 格
        const gx = x + ri(-2, 2), gy = y + ri(-2, 2);
        if ((gx !== x || gy !== y) && get(gx, gy) === ok) { guards.push({ type: 'riot', x: gx * TILE + 8, y: gy * TILE + 8 }); break; }
      }
      return;
    }
  }
  // 在範圍內找一格地板，放固定守衛
  function guard(type, x0, y0, w, h, okTile = T_FLOOR) {
    for (let k = 0; k < 60; k++) { const x = x0 + rnd(w), y = y0 + rnd(h); if (get(x, y) === okTile && !nearDoor(x, y)) { guards.push({ type, x: x * TILE + 8, y: y * TILE + 8 }); return; } }
  }

  // 超市：一排排貨架、收銀台；物資多，有 3 個掠奪者
  // ---- 室內格局用的小工具 ----
  // 內牆：把一段地板變成牆；緊貼外牆門口的那幾格跳過（不會把門堵死，變成多一個開口）
  const innerWall = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) === T_FLOOR && !nearDoor(x, y)) set(x, y, T_WALL); };
  const innerDoor = (...xy) => { for (let k = 0; k < xy.length; k += 2) if (get(xy[k], xy[k + 1]) === T_WALL) set(xy[k], xy[k + 1], T_FLOOR); };
  const furnIf = (x, y, w, h, kind) => { if (canFurn(x, y, w, h)) { putFurn(x, y, w, h, kind); return true; } return false; };
  const contIf = (kind, x, y) => { if (get(x, y) === T_FLOOR && !nearDoor(x, y)) addContainer(kind, x, y); };


  // ---- 第 220 項：小鎮的陸地形狀（只有新的小鎮）----
  // land：1＝小鎮的範圍（蓋房子、拉路的地方）、0＝外面的森林。形狀是「圓角的方形」加上幾個大波浪：
  //   四個角削圓，每一邊有的地方往裡凹、有的地方往外凸，每次都不一樣 → 小鎮不再是一個正方形
  // spotCand：出生點／撤離點的候選位置（6 個：四個角落方向＋上下兩邊的中間），放在形狀邊緣往裡 5 格
  const land = new Uint8Array(W * H).fill(1);
  let spotCand = [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4], [W >> 1, 3], [W >> 1, H - 4]];
  if (theme === 'town' && ORGANIC) {
    const cx = W / 2, cy = H / 2, R0 = W / 2 - 2, pw = rr(2.6, 3.4);           // pw：越大越方、越小越圓
    const waves = [2, 3, 5].map(f => ({ f, a: rr(.03, f === 2 ? .07 : .05), p: Math.random() * 6.283 }));
    const radius = th => .9 + waves.reduce((s, w) => s + w.a * Math.sin(w.f * th + w.p), 0);
    const inside = (fx, fy) => { const u = (fx - cx) / R0, v = (fy - cy) / R0; return Math.pow(Math.pow(Math.abs(u), pw) + Math.pow(Math.abs(v), pw), 1 / pw) < Math.min(.97, radius(Math.atan2(v, u))); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) land[y * W + x] = inside(x + .5, y + .5) && x > 3 && y > 3 && x < W - 4 && y < H - 4 ? 1 : 0;
    spotCand = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].map(([dx, dy]) => {
      const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n; let s = 0;
      while (land[Math.round(cy + uy * (s + 1)) * W + Math.round(cx + ux * (s + 1))]) s++;   // 從中心往這個方向走到形狀的邊
      return [Math.round(cx + ux * (s - 5)), Math.round(cy + uy * (s - 5))];
    });
  }
  const G = { mapId, theme, COLS, ROWS, W, H, t, zone, fst, furn, lamps, guards, get, set, setZ, putFurn, rooms, containers, buildings, doors, cars, putCar, parkLots, fountains, bigCars, tracks, noBarrier, noVeh, gapTracks, gapCore, barLines, uturns, parkGatesL, tapeLv, arrowDir, workLights, roadLines, fieldPaths, noLamp, yards, policeArea, basements, building, nearDoor, canFurn, areaIs, addContainer, riotSpots, placeRiot, guard, innerWall, innerDoor, furnIf, contIf, land, spotCand };
  for (const k in MG) G[k] = (...a) => MG[k](G, ...a);
  return G;
}
