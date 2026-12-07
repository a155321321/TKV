'use strict';
// ===== 4. 地圖產生 =====
// 每一格是一個數字：地面、牆、室內地板、樹、車
const T_G = 0, T_WALL = 1, T_FLOOR = 2, T_TREE = 3, T_CAR = 4, T_FURN = 5, T_STAIR = 6;   // 5 家具、6 樓梯（藏身處用）
// 二樓用的：8 窗戶（擋路，不擋視線、不擋子彈）、9 「外面的半空中」（站在二樓時，建築外面＝走不出去，但看得到、打得到）
const T_WIN = 8, T_AIR = 9;
const T_BUSH = 10;                                                     // 灌木叢：擋視線、不擋子彈、走過去會變慢（第 121 項）
const T_BIG = 11;                                                      // 公車、貨車（第 141 項）：比較高，擋路、擋子彈、也擋視線
const solidMove = v => v === T_WALL || v === T_TREE || v === T_CAR || v === T_FURN || v === T_WIN || v === T_AIR || v === T_BIG;   // 會擋住移動（樹＝只有樹幹那一格）
const solidSight = v => v === T_WALL || v === T_TREE || v === T_BUSH || v === T_BIG;   // 會擋住視線（一般汽車比較矮，不擋；樹冠也不擋）

// ---- 家具代號表（第 3 步整理）----
// 地圖上每一格除了「格子種類」（上面的 T_*），還記了一個「家具代號」（M.furn、二樓／地下室的 up.furn），0＝沒有家具。
// 原本程式裡直接寫數字（例如 12＝拒馬），現在改用這裡的名稱。數字本身沒有改，存在地圖裡的值也一樣。
// 新增家具時：在這裡加一個新名稱和沒用過的數字（目前 23～30、58、77 以後沒用到）。
const FURN = {
  // 室內家具
  SHELF: 1,            // 貨架（超市）；在地下室畫成鐵架子
  REGISTER: 2,         // 收銀台
  DESK: 3,             // 辦公桌
  BED: 4,              // 床
  SINK: 5,             // 流理台
  LONG_TABLE: 14,      // 會議長桌
  SOFA: 15,            // 沙發
  ROUND_TABLE: 16,     // 小圓桌
  BATHTUB: 17,         // 浴缸
  BOOKCASE: 18,        // 書櫃
  // 戶外、公園、停車場、加油站
  FOUNTAIN_OLD: 6,     // 舊的 2×2 噴水池（第 144 項之後公園改用 FOUNTAIN）
  BENCH: 7,            // 長椅
  SLIDE: 8,            // 溜滑梯
  GAS_PUMP: 9,         // 加油機
  LUMBER: 10,          // 建材堆（工地）
  PLANTER: 19,         // 停車場的花圃
  PAY_MACHINE: 20,     // 停車場繳費機
  FOUNTAIN: 21,        // 圓形噴水池（3×3）
  POND: 22,            // 池塘
  // 地下室出口、封鎖線
  HATCH: 11,           // 出生點旁的地下室出口
  BARRICADE: 12,       // 拒馬（封鎖線，真的沒路時可以拆）
  JERSEY: 13,          // 水泥護欄（封鎖線、檢查站門柱）
  // 樓梯間（第 103、157、167 項）
  STAIR_LANDING: 31,   // 轉身的平台
  STAIR_UP: 32,        // 往上走的台階
  STAIR_DOWN: 33,      // 往下走的台階
  STAIR_BOTTOM: 34,    // 樓梯底部（舊的畫法）
  STAIR_RAIL: 35,      // 樓梯井的欄杆（二樓看下面）
  STAIR_WALL_1: 36,    // 第一段樓梯的上方（從上一層看＝室內牆）
  STAIR_WALL_2: 37,    // 一樓看到的第二段樓梯（室內牆）
  STAIR_TO_B1: 38,     // 往地下室走的樓梯（一樓這段）
  STAIR_B1_WALL: 39,   // 往地下室那段（一樓走不到，畫成室內牆）
  // 倉庫（第 158 項）
  FENCE: 40,           // 鐵網（真的沒路時可以剪開）
  FORKLIFT: 41,        // 堆高機
  RACK: 42,            // 高貨架
  PALLET: 43,          // 棧板
  WORKBENCH: 44,       // 工作台
  GATE_POST: 45,       // 大門的門柱
  // 空地、菜園（第 161、169 項）
  RUBBLE: 46,          // 碎磚堆（走得過去）
  SCARECROW: 48,       // 稻草人
  TENT: 49,            // 帳篷
  CAMPFIRE: 50,        // 熄掉的營火
  GARDEN_FENCE: 53,    // 菜園的矮木籬笆
  // 警察局（第 157 項）
  POLICE_FENCE: 47,    // 警察局圍牆（矮牆＋鐵欄杆）
  GUN_RACK: 51,        // 槍架
  BUNK: 52,            // 宿舍上下鋪
  CELL_BARS: 54,       // 拘留室鐵欄杆
  CELL_DOOR_OPEN: 55,  // 打開的牢門
  CELL_DOOR_LOCKED: 56,// 鎖住的牢門（按住 E 撬開）
  CELL_BED: 57,        // 拘留室床板
  CHAIR: 59,           // 椅子（偵訊室）
  // 檢查站、路障（第 173、175、176、184 項）
  WORK_LIGHT: 60,      // 工地照明燈
  SANDBAGS: 61,        // 沙包（裝飾，不擋路）
  FALLEN_FENCE: 62,    // 倒在地上的籬笆
  ROADBLOCK: 63,       // 死路盡頭的施工路障
  CONTAINER_H: 64,     // 橫的大貨櫃（64、65 兩種輪流）
  CONTAINER_H2: 65,
  CONTAINER_V: 66,     // 直的大貨櫃（66、67 兩種輪流）
  CONTAINER_V2: 67,
  SANDBAG_WALL: 68,    // 沙包牆（擋路）
  WARNING_SIGN: 69,    // 警告牌
  FALLEN_CONE: 70,     // 倒下的交通錐
  SHELL_CASINGS: 71,   // 地上的彈殼
  // 公園入口（第 185 項）
  PARK_PILLAR: 72,     // 石柱門柱
  TRASH_BIN: 73,       // 垃圾桶
  PARK_MAP_SIGN: 74,   // 公園地圖告示牌
  FLOWER_BED: 75,      // 矮花圃
  HEDGE: 76,           // 修剪過的矮灌木
};

// 找一條從 a 到 b 的路（格子座標）：空地走起來便宜、樹很貴（要砍）、牆／車／家具走不過去
// 如果最便宜的路要經過樹，就把路上的樹砍掉，通道寬 2 格；本來就走得到的話什麼都不改
// （拒馬、水泥護欄也可以拆，但比樹更貴 → 只有真的沒路時才會拆開封鎖線）
const isBarrier = (t, furn, i) => t[i] === T_FURN && furn && (furn[i] === FURN.BARRICADE || furn[i] === FURN.JERSEY || furn[i] === FURN.FENCE);   // 40：倉庫的鐵網（真的沒路時可以剪開）
function carvePath(t, W, H, a, b, furn) {
  const N = W * H, cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
  const start = a[1] * W + a[0], goal = b[1] * W + b[0];
  // 第 182 項第三批：本來就走得到（就算要繞很遠、從封鎖線的缺口過去）就什麼都不改
  // （原本只比「代價」，繞路超過 40 格時會覺得拆一格拒馬比較便宜 → 封鎖線被拆出洞）
  { const seen = new Uint8Array(N), q = [start]; seen[start] = 1;
    while (q.length) { const i = q.pop(); if (i === goal) return; const x = i % W, y = i / W | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1 || seen[j] || solidMove(t[j])) continue; seen[j] = 1; q.push(j); } } }
  const heap = [[0, start]]; cost[start] = 0;
  const push = (c, i) => {                                         // 最小堆積（先處理最便宜的）
    heap.push([c, i]); let k = heap.length - 1;
    while (k > 0) { const pk = (k - 1) >> 1; if (heap[pk][0] <= heap[k][0]) break; [heap[pk], heap[k]] = [heap[k], heap[pk]]; k = pk; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let k = 0;
      for (;;) { const l = k * 2 + 1, r = l + 1; let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; }
    }
    return top;
  };
  while (heap.length) {
    const [c, i] = pop();
    if (c > cost[i]) continue;
    if (i === goal) break;
    const x = i % W, y = i / W | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
      const v = t[ny * W + nx], j = ny * W + nx, barr = isBarrier(t, furn, j);
      if (v === T_WALL || v === T_CAR || v === T_WIN || (v === T_FURN && !barr)) continue;   // 窗戶走不過去
      const nc = c + (v === T_TREE ? 12 : barr ? 40 : 1);
      if (nc < cost[j]) { cost[j] = nc; prev[j] = i; push(nc, j); }
    }
  }
  if (cost[goal] === Infinity) return;
  for (let i = goal; i !== -1; i = prev[i]) {                      // 沿著路砍樹（2×2，通道比角色寬）
    const x = i % W, y = i / W | 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const nx = x + dx, ny = y + dy;
      // 樹：砍 2×2（通道比角色寬）；拒馬／護欄：只拆路線正好經過的那一格（不然沿著封鎖線走會把整條拆掉）
      const onPath = dx === 0 && dy === 0;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && (t[ny * W + nx] === T_TREE || (onPath && isBarrier(t, furn, ny * W + nx)))) { t[ny * W + nx] = T_G; if (furn) furn[ny * W + nx] = 0; }
    }
  }
}
// 小鎮的道路：寬幾格（RW）、街區＋馬路的週期（橫 ROAD_PX、直 ROAD_PY）——畫馬路標線、放車子等地方都用這幾個數字
const RW = 3, ROAD_PX = 12 + RW, ROAD_PY = 10 + RW;
// 第 182 項：小鎮用新的生成（先放建築、再依交通需要拉路）；網址加上 ?grid 就改回舊的方格生成（比較用）
const ORGANIC = !/[?&]grid\b/.test(location.search);
const isRoadCol = x => (x - 2) % ROAD_PX >= 12, isRoadRow = y => (y - 2) % ROAD_PY >= 10;   // 這一行／列是不是直向／橫向馬路

// ===== 地圖產生的分流（第 7 步）=====
// 每一種地圖（MAPS 裡的 theme）由一個「產生函式」負責：輸入 mapId，回傳地圖資料 M（要有哪些欄位見 MAP_SPEC.md）。
// 新地圖：在 MAPS 加一筆、取一個新的 theme，寫一個產生函式（建議放在 js/mapgen/ 裡自己的檔案），然後登記：
//   MAP_GENERATORS.新theme = mapId => { ...; return M; };
// 新地圖只需要提供「必要」的欄位，其他欄位會由 mapDefaults 補上空的預設值；沒有自己畫外觀（M.canvas）的話，用林場的畫法畫。
const MAP_GENERATORS = {};
// 小鎮、林場拆出來的各種建築、區域的產生函式（js/mapgen/ 裡的檔案會把函式放進來，例如 MG.makeMarket）
const MG = {};
function genMap(mapId) {
  const gen = MAP_GENERATORS[MAPS[mapId].theme];
  if (!gen) return genBuiltinMap(mapId);                     // 小鎮、林場（還沒登記的舊流程）
  const M = gen(mapId);
  mapDefaults(M, MAPS[mapId].theme);
  if (!M.canvas) M.canvas = renderMapCanvas(M);
  return M;
}
// 地圖資料的預設值：遊戲其他部分會讀這些欄位，新地圖沒提供的就補上「空的」
function mapDefaults(M, theme) {
  const N = M.w * M.h;
  const def = (k, v) => { if (M[k] === undefined) M[k] = v; };
  def('theme', theme);
  def('zone', new Uint8Array(N)); def('fst', new Uint8Array(N).fill(255)); def('furn', new Uint8Array(N));
  def('tapeLv', new Uint8Array(N)); def('arrowDir', new Uint8Array(N));
  def('doors', new Set()); def('camp', null); def('hatch', null);
  for (const k of ['buildings', 'basements', 'lamps', 'guards', 'cars', 'trees', 'parkLots', 'bigCars', 'tracks', 'fountains', 'yards', 'policeArea',
                   'gapTracks', 'workLights', 'fieldPaths', 'roadLines', 'barLines', 'uturns', 'parkGates']) def(k, []);
  def('organic', false); def('land', null);
  return M;
}
// 小鎮、林場的產生流程（原本的 genMap，內容沒改）
function genBuiltinMap(mapId) {
  const G = newGenCtx(mapId);                                 // 第 7 步：空地圖、共用的小工具在 js/mapgen/ctx.js；各種建築、區域在 js/mapgen/ 的其他檔案
  const { theme, COLS, ROWS, W, H, t, zone, fst, furn, lamps, guards, get, set, setZ, putFurn, rooms, containers, buildings, doors, cars, putCar, parkLots, fountains, bigCars, tracks, noBarrier, noVeh, gapTracks, gapCore, barLines, uturns, parkGatesL, tapeLv, arrowDir, workLights, roadLines, fieldPaths, noLamp, yards, policeArea, basements, building, nearDoor, canFurn, areaIs, addContainer, riotSpots, placeRiot, guard, innerWall, innerDoor, furnIf, contIf, furnishCabin, furnishHouse, makeConstruction, makeGarden, makeGasStation, makeLot, makeMarket, makeOffice, makePark, makeParkingLot, makePolice, makeWarehouse, officeWing, organicTown, parkGates } = G;
  // 地形與建築（依地圖種類）
  let camp = null;
  let makeLine = null;                                         // 小鎮：畫一道封鎖線的方法（等撤離點選好再畫，第 139 項）
  if (theme === 'town' && !ORGANIC) {                         // 舊的方格生成（網址加 ?grid 才會用，第 182 項）
    makeLine = MG.townGrid(G);                                 // js/mapgen/town_grid.js
  } else if (theme === 'town') {
    // ===== 第 182 項：新的小鎮生成（第一批）——先有主幹道當骨架，再放大型建築，從正門拉支線接上路網，補幾條環，最後放成群的民房 =====
    organicTown();
  } else {
    camp = MG.forest(G);                                       // js/mapgen/forest.js
  }
  G.camp = camp; G.makeLine = makeLine;
  // 放東西、樓層、最後檢查（依序執行；每一步在 js/mapgen/ 的哪個檔案寫在右邊）
  MG.placeContainers(G);             // js/mapgen/placement.js
  MG.placeSpawn(G);                  // js/mapgen/placement.js
  MG.placeCheckpoints(G);            // js/mapgen/placement.js
  MG.placeExtracts(G);               // js/mapgen/placement.js
  MG.placeBarriers(G);               // js/mapgen/placement.js
  MG.placeVehicles(G);               // js/mapgen/placement.js
  MG.borderForest(G);                // js/mapgen/border_forest.js（第 208 項：邊緣的樹林帶，只有小鎮）
  MG.clearAndConnect(G);             // js/mapgen/placement.js
  MG.placeHatchSupply(G);            // js/mapgen/placement.js
  MG.addWindows(G);                  // js/mapgen/floors.js
  MG.addUpperFloors(G);              // js/mapgen/floors.js
  MG.collectTrees(G);                // js/mapgen/finalize.js
  MG.finalCheck(G);                  // js/mapgen/finalize.js
  // 第 234 項：照明燈那一格後來被別的東西蓋掉了（例如另一道封鎖線的拒馬、水泥護欄）→ 這盞燈的光也拿掉（不然會有一個飄在半空中的燈面）
  for (let k = workLights.length - 1; k >= 0; k--) { const l = workLights[k], i = ((l.y - 8) / TILE) * W + (l.x - 8) / TILE; if (furn[i] !== FURN.WORK_LIGHT) workLights.splice(k, 1); }
  const { extracts, hatch, spawn, trees } = G;
  const M = { w: W, h: H, t, containers, spawn, extracts, camp, theme, buildings, doors, zone, fst, furn, lamps, guards, hatch, cars, trees, parkLots, bigCars, tracks, fountains, yards, basements, policeArea, gapTracks, tapeLv, arrowDir, workLights, fieldPaths, roadLines, barLines, uturns, parkGates: parkGatesL, organic: ORGANIC && theme === 'town', land: G.land, medians: G.medians || [] };
  M.canvas = renderMapCanvas(M);
  return M;
}

function rollLoot(kind) {
  const out = [], tbl = LOOT[kind];
  if (!tbl) return out;
  const cnt = LOOT_COUNT[kind] || LOOT_COUNT.default, n = ri(cnt[0], cnt[1]);   // 第 3 步：件數改讀 02_data.js 的 LOOT_COUNT
  for (let i = 0; i < n; i++) {
    const e = pickWeighted(tbl);
    const it = makeItem(e[0], e[2] ? ri(e[2][0], e[2][1]) : 1);
    if (ITEMS[it.id].type === 'weapon') it.mag = rnd(WEAPONS[it.id].mag + 1);
    addItem(out, it);
  }
  if (kind === 'gunlocker') {                                  // 第 157 項：槍械櫃一定有彈藥；約 35% 有一把槍（手槍、衝鋒槍、霰彈槍常見，突擊步槍少見）
    if (!out.some(it => ITEMS[it.id].type === 'ammo')) addItem(out, makeItem(['ammo_p', 'ammo_s', 'ammo_r'][rnd(3)], ri(12, 30)));
    if (Math.random() < .35) { const g = pickWeighted([['pistol', 35], ['smg', 28], ['shotgun', 25], ['rifle', 12]])[0], it = makeItem(g); it.mag = rnd(WEAPONS[g].mag + 1); addItem(out, it); }
  }
  return out;
}

