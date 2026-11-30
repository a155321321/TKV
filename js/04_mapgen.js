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
  def('organic', false);
  return M;
}
// 小鎮、林場的產生流程（原本的 genMap，內容沒改）
function genBuiltinMap(mapId) {
  const theme = MAPS[mapId].theme;
  // 小鎮：10 欄 × 5 列的街區（每個街區 12 格＋馬路 2 格 → 寬 10×14+4 = 144 格，比原本 7 欄寬 41%）
  const COLS = 8;
  // 地圖是正方形：小鎮 8 欄 × 9 列街區（116×116 格）；林場 104×104 格
  const ROWS = 9;
  // 第 147 項：馬路 3 格寬（原本 2 格）。街區 12×10 格不變 → 每一欄 12＋3＝15 格、每一列 10＋3＝13 格，地圖變成 124×124
  const W = theme === 'town' ? COLS * ROAD_PX + 4 : 104, H = theme === 'town' ? W : 104, t = new Uint8Array(W * H);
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

  // ---- 小鎮的各種區域 ----
  // 公園（第 143 項）：不對稱、自然的格局——彎彎曲曲的步道從隨機位置的入口連到一兩個小廣場；
  // 噴水池（3×3、圓形）在其中一個廣場上；另一處有不規則的小池塘；樹林一群一群、長椅沿著步道、溜滑梯在一角；有瘋狗
  function makePark(x0, y0, w, h) {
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
  }
  // ---- 第 185 項：公園入口（新的小鎮：公園每一面有路的邊各一個）----
  //   兩根石柱（擋路）中間 3 格的開口、上面一塊拱形名牌（畫在地圖上，不擋路）；開口往裡是一小塊鋪石廣場，接到最近的步道
  //   旁邊：垃圾桶、公園地圖告示牌（擋路）、長椅；入口兩旁的矮花圃、沿著路那一面斷斷續續的矮灌木（不擋路）
  function parkGates(x0, y0, w, h, sides) {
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
  }
  // 超市：一排排貨架、收銀台；物資多，有 3 個掠奪者
  // ---- 室內格局用的小工具 ----
  // 內牆：把一段地板變成牆；緊貼外牆門口的那幾格跳過（不會把門堵死，變成多一個開口）
  const innerWall = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) === T_FLOOR && !nearDoor(x, y)) set(x, y, T_WALL); };
  const innerDoor = (...xy) => { for (let k = 0; k < xy.length; k += 2) if (get(xy[k], xy[k + 1]) === T_WALL) set(xy[k], xy[k + 1], T_FLOOR); };
  const furnIf = (x, y, w, h, kind) => { if (canFurn(x, y, w, h)) { putFurn(x, y, w, h, kind); return true; } return false; };
  const contIf = (kind, x, y) => { if (get(x, y) === T_FLOOR && !nearDoor(x, y)) addContainer(kind, x, y); };

  // 超市：3 種格局隨機挑一種；物資多，有 3 個守衛
  function makeMarket(x0, y0, w, h) {
    building(x0, y0, w, h, 'market');
    const ix = x0 + 1, iy = y0 + 1, v = rnd(3);
    if (v === 0) {                                            // A：兩排橫的貨架＋收銀台
      for (const row of [iy + 1, iy + 4]) for (const sx of [ix + 1, ix + 8, ix + 15]) {
        putFurn(sx, row, 5, 1, FURN.SHELF);
        if (Math.random() > .3) contIf('shelf', sx + rnd(5), row + 1);
        if (Math.random() > .5) contIf('shelf', sx + rnd(5), row - 1);
      }
      furnIf(ix + 6, iy + 6, 2, 1, FURN.REGISTER); furnIf(ix + 13, iy + 6, 2, 1, FURN.REGISTER);
      contIf('register', ix + 8, iy + 6); if (Math.random() > .4) contIf('register', ix + 15, iy + 6);
    } else if (v === 1) {                                     // B：直的貨架一排排，收銀台在右側
      for (const sx of [ix + 2, ix + 6, ix + 10, ix + 14, ix + 18]) {
        furnIf(sx, iy + 1, 1, 4, FURN.SHELF);
        if (Math.random() > .3) contIf('shelf', sx + 1, iy + 1 + rnd(4));
        if (Math.random() > .5) contIf('shelf', sx - 1, iy + 1 + rnd(4));
      }
      for (const ry of [iy + 1, iy + 4]) { furnIf(ix + 22, ry, 1, 2, FURN.REGISTER); contIf('register', ix + 21, ry); }
    } else {                                                  // C：前面賣場、後面用內牆隔出倉庫（從一個小門進去）
      innerWall(ix, iy + 3, ix + w - 3, iy + 3);
      const dx = ix + 4 + rnd(w - 10); innerDoor(dx, iy + 3, dx + 1, iy + 3);
      for (let k = 0; k < 6; k++) contIf(Math.random() < .25 ? 'milcrate' : 'crate', ix + rnd(w - 2), iy + rnd(3));   // 倉庫：很多箱子
      for (const sx of [ix + 1, ix + 8, ix + 15]) { if (furnIf(sx, iy + 5, 5, 1, FURN.SHELF)) { if (Math.random() > .3) contIf('shelf', sx + rnd(5), iy + 4); if (Math.random() > .5) contIf('shelf', sx + rnd(5), iy + 6); } }
      furnIf(ix + 9, iy + 7, 2, 1, FURN.REGISTER); contIf('register', ix + 11, iy + 7);
    }
    for (let i = 0; i < 3; i++) guard('raider', ix, iy, w - 2, h - 2);
    riotSpots.push([ix, iy, w - 2, h - 2, T_FLOOR]);
  }
  // 辦公室：4 種格局隨機挑一種；值錢的東西多，有 2 個守衛（內部範圍：x lx+1～lx+10、y ly+1～ly+8）
  // 第 159 項：辦公室改成 2 個街區（橫的，中間的馬路也蓋進去）＝ 27×10 格
  //   左半邊（x 1～10）、右半邊（x 16～25）各挑一種原本的格局；中間 x 11～15 是大廳（接待櫃台），大廳兩側用牆隔開、各開一個門
  function makeOffice(lx, ly) {
    const OW = 12 + ROAD_PX;
    building(lx, ly, OW, 10, 'office');
    const ox = lx + 11, oy = ly + 9;                          // 大廳：南面正門（兩格）
    if (oy < H - 2) for (const dx of [1, 2]) { set(ox + dx, oy, T_FLOOR); doors.add((ox + dx) + ',' + oy); if (get(ox + dx, oy + 1) !== T_FLOOR) set(ox + dx, oy + 1, T_G); }
    for (const wx of [lx + 11, lx + 15]) {                    // 大廳兩側的牆＋門
      innerWall(wx, ly + 1, wx, ly + 8);
      const dy = ly + 2 + rnd(5); innerDoor(wx, dy, wx, dy + 1);
    }
    furnIf(lx + 12, ly + 6, 3, 1, FURN.REGISTER);                         // 接待櫃台
    officeWing(lx, ly, rnd(4)); officeWing(lx + 15, ly, rnd(4));
    for (let i = ri(3, 4); i > 0; i--) guard('raider', lx + 1, ly + 1, OW - 2, 8);
    riotSpots.push([lx + 1, ly + 1, OW - 2, 8, T_FLOOR]);
  }
  // 辦公室的一半（原本一整棟的 4 種格局）：lx 是這一半的左邊（x 1～10 是房間）
  function officeWing(lx, ly, v) {
    const X = d => lx + d, Y = d => ly + d, desk = (dx, dy, cdy) => { if (furnIf(X(dx), Y(dy), 2, 1, FURN.DESK) && Math.random() > .3) contIf('desk', X(dx) + rnd(2), Y(cdy)); };
    if (v === 0) {                                            // A：用內牆隔成 3 間
      innerWall(X(6), Y(1), X(6), Y(8)); innerDoor(X(6), Y(3), X(6), Y(4));
      innerWall(X(7), Y(5), X(10), Y(5)); innerDoor(X(8), Y(5), X(9), Y(5));
      desk(2, 2, 3); desk(2, 6, 7); desk(8, 2, 3); desk(8, 7, 8);
      for (const [dx, dy] of [[5, 1], [1, 8], [10, 8], [10, 1]]) if (Math.random() > .35) contIf('filing', X(dx), Y(dy));
    } else if (v === 1) {                                     // B：開放式辦公區＋角落一間經理室
      desk(2, 2, 3); desk(5, 2, 3); desk(2, 5, 6); desk(5, 5, 6);
      innerWall(X(8), Y(1), X(8), Y(4)); innerWall(X(9), Y(4), X(10), Y(4)); innerDoor(X(8), Y(2), X(8), Y(3));
      desk(9, 1, 2); contIf('filing', X(10), Y(3));
      for (const [dx, dy] of [[1, 8], [10, 8]]) if (Math.random() > .3) contIf('filing', X(dx), Y(dy));
    } else if (v === 2) {                                     // C：中間一條走廊，上下各兩間小辦公室
      innerWall(X(1), Y(3), X(10), Y(3)); innerWall(X(1), Y(6), X(10), Y(6));
      innerWall(X(5), Y(1), X(5), Y(2)); innerWall(X(5), Y(7), X(5), Y(8));
      innerDoor(X(2), Y(3), X(3), Y(3), X(7), Y(3), X(8), Y(3), X(2), Y(6), X(3), Y(6), X(7), Y(6), X(8), Y(6));
      desk(2, 1, 2); desk(7, 1, 2); desk(2, 8, 7); desk(7, 8, 7);
      contIf('filing', X(1), Y(4)); contIf('filing', X(10), Y(5));
    } else {                                                  // D：會議室（長桌）＋茶水間＋小辦公室
      innerWall(X(6), Y(1), X(6), Y(8)); innerDoor(X(6), Y(6), X(6), Y(7));
      innerWall(X(7), Y(4), X(10), Y(4)); innerDoor(X(8), Y(4), X(9), Y(4));
      furnIf(X(2), Y(3), 3, 2, FURN.LONG_TABLE); contIf('filing', X(1), Y(1)); contIf('filing', X(1), Y(8));   // 會議長桌
      furnIf(X(7), Y(1), 2, 1, FURN.SINK); contIf('fridge', X(10), Y(1));                                 // 茶水間：流理台、冰箱
      desk(8, 8, 7);
    }
  }
  // ---- 第 158 項：廢棄大倉庫（2×2 或 3×2 個街區）----
  //   外圈人行道 → 裡面一圈鐵網（南邊有大門、其他邊有 2～3 個破洞）→ 貨場（水泥地、疊起來的大貨櫃）→ 中間是倉庫本體（只有 1F）
  //   倉庫：南面一排鐵捲門（大多關著，1～2 個拉起一半可以進去）、側面鐵門；裡面一排排高貨架、堆高機、棧板、工作台、角落一間管理室
  function makeWarehouse(x0, y0, w, h, allowed = ['s', 'w', 'e']) {   // allowed：外面確定有路的邊（第 176 項）；回傳大門開在哪一邊
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      setZ(x, y, edge ? 1 : 6); set(x, y, T_G); furn[y * W + x] = 0;
    }
    noBarrier.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 鐵網（40）＋大門的門柱（45）
    const fx0 = x0 + 1, fy0 = y0 + 1, fx1 = x0 + w - 2, fy1 = y0 + h - 2;
    // 第 171 項：大門開在南、西、東其中一邊（外面要有路：不在地圖最邊邊），位置在那一邊上完全隨機（離轉角至少 2 格，門柱放得下）
    const sideOK = { s: y0 + h < H - 3, w: x0 > 3, e: x0 + w < W - 4 };
    const gs = ['s', 'w', 'e'].filter(s => sideOK[s] && allowed.includes(s)), gSide = gs.length ? gs[rnd(gs.length)] : 's';
    const ga = gSide === 's' ? fx0 + 2 + rnd(Math.max(1, fx1 - fx0 - 7)) : fy0 + 2 + rnd(Math.max(1, fy1 - fy0 - 7));   // 大門從第幾格開始（5 格寬）
    const onGateLine = (x, y) => gSide === 's' ? y === fy1 : gSide === 'w' ? x === fx0 : x === fx1;
    const along = (x, y) => gSide === 's' ? x : y;
    const isGate = (x, y) => onGateLine(x, y) && along(x, y) >= ga && along(x, y) < ga + 5;
    const isPost = (x, y) => onGateLine(x, y) && (along(x, y) === ga - 1 || along(x, y) === ga + 5);
    const holes = new Set();
    for (const side of ['n', 's', 'w', 'e'].filter(s => s !== gSide).sort(() => Math.random() - .5).slice(0, ri(2, 3))) {   // 破洞：2 格寬，開在沒有大門的邊
      if (side === 'n' || side === 's') { const x = fx0 + 3 + rnd(fx1 - fx0 - 6), y = side === 'n' ? fy0 : fy1; holes.add(x + ',' + y); holes.add((x + 1) + ',' + y); }
      else { const x = side === 'w' ? fx0 : fx1, y = fy0 + 3 + rnd(fy1 - fy0 - 6); holes.add(x + ',' + y); holes.add(x + ',' + (y + 1)); }
    }
    for (let y = fy0; y <= fy1; y++) for (let x = fx0; x <= fx1; x++) {
      if (!(x === fx0 || x === fx1 || y === fy0 || y === fy1) || holes.has(x + ',' + y)) continue;
      if (isGate(x, y)) continue;                                                // 大門（5 格寬，開著）
      putFurn(x, y, 1, 1, isPost(x, y) ? FURN.GATE_POST : FURN.FENCE);
    }
    // 第 160 項：大門前面那段人行道改成水泥車道（貨車進出），倉庫範圍裡不放路燈（外圍四個角除外）
    for (let k = ga - 1; k <= ga + 5; k++) { if (gSide === 's') setZ(k, y0 + h - 1, 6); else setZ(gSide === 'w' ? x0 : x0 + w - 1, k, 6); }
    noLamp.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 倉庫本體：大門開在側邊時，那一側的貨場加寬到 5 格（貨車開得進去）
    const bx = gSide === 'w' ? x0 + 7 : x0 + 5, by = y0 + 3, bw = gSide === 's' ? w - 10 : w - 12, bh = h - 10;
    yards.push({ x0, y0, x1: x0 + w - 1, y1: y0 + h - 1, gSide, ga, rollY: by + bh, bx, bw });
    building(bx, by, bw, bh, 'warehouse');
    const b = buildings[buildings.length - 1]; b.rollers = [];
    const yS = by + bh - 1, nR = bw >= 28 ? 4 : 3, seg = Math.floor((bw - 2) / nR);
    const openSet = new Set([rnd(nR)]); if (Math.random() < .5) openSet.add(rnd(nR));
    for (let i = 0; i < nR; i++) {                                               // 鐵捲門（4 格寬）
      const rx = bx + 1 + i * seg + Math.floor((seg - 4) / 2), open = openSet.has(i);
      b.rollers.push({ x: rx, w: 4, open });
      if (open) for (let k = 0; k < 4; k++) { set(rx + k, yS, T_FLOOR); doors.add((rx + k) + ',' + yS); set(rx + k, yS + 1, T_G); }
    }
    const sideDoors = [2, 3].sort(() => Math.random() - .5).slice(0, ri(1, 2));
    if (gSide === 'w' && !sideDoors.includes(2)) sideDoors.push(2);             // 大門那一側的牆一定有一個鐵門（第 171 項）
    if (gSide === 'e' && !sideDoors.includes(3)) sideDoors.push(3);
    for (const s of sideDoors) {                                                 // 側面的鐵門（2 格）
      const x = s === 2 ? bx : bx + bw - 1, ox = s === 2 ? -1 : 1, y = by + 2 + rnd(bh - 6);
      for (const dy of [0, 1]) { set(x, y + dy, T_FLOOR); doors.add(x + ',' + (y + dy)); set(x + ox, y + dy, T_G); }
    }
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    // 管理室：左上或右上角一間 6×4 的小房間（辦公桌、檔案櫃）；也是鎮暴點的候選地點
    const left = Math.random() < .5, rx0 = left ? ix : ix + iw - 6, wallX = left ? ix + 6 : ix + iw - 7;
    innerWall(wallX, iy, wallX, iy + 4); innerWall(Math.min(rx0, wallX), iy + 4, Math.max(rx0 + 5, wallX), iy + 4);
    innerDoor(rx0 + 2, iy + 4, rx0 + 3, iy + 4);
    furnIf(rx0 + 1, iy + 1, 2, 1, FURN.DESK); contIf('desk', rx0 + 1 + rnd(2), iy + 2); contIf('filing', left ? rx0 + 5 : rx0, iy);
    riotSpots.push([rx0, iy, 6, 4, T_FLOOR]);
    const inOffice = (x, y) => x >= Math.min(rx0, wallX) - 1 && x <= Math.max(rx0 + 5, wallX) + 1 && y <= iy + 5;
    // 高貨架：一排一排（每段 5 格，中間留 2 格的走道），下面的走道放倉庫木箱；最南邊 3 排是裝卸區，不放貨架
    for (let ry = iy + 1; ry <= iy + ih - 4; ry += 3) for (let sx = ix + 1; sx + 4 <= ix + iw - 2; sx += 7) {
      let ok = true; for (let k = 0; k < 5; k++) if (inOffice(sx + k, ry)) ok = false;
      if (!ok || !furnIf(sx, ry, 5, 1, FURN.RACK)) continue;
      if (Math.random() < .55) contIf('wcrate', sx + rnd(5), ry + 1);
    }
    // 裝卸區：堆高機、棧板、工作台＋工具箱
    const ly = iy + ih - 3;
    for (let k = 0, n = 0; k < 30 && n < ri(1, 2); k++) if (furnIf(ix + 2 + rnd(iw - 5), ly + rnd(2), 2, 1, FURN.FORKLIFT)) n++;
    for (let k = 0, n = 0; k < 40 && n < ri(3, 5); k++) { const px = ix + 1 + rnd(iw - 2), py = ly + rnd(3); if (furnIf(px, py, 1, 1, FURN.PALLET)) { n++; if (Math.random() < .4) contIf('wcrate', px + (Math.random() < .5 ? -1 : 1), py); } }
    const benchX = left ? ix + iw - 1 : ix;                                     // 工作台靠在沒有管理室的那一邊牆上
    if (furnIf(benchX, ly - 2, 1, 2, FURN.WORKBENCH)) { contIf('toolbox', benchX + (left ? -1 : 1), ly - 2); contIf('toolbox', benchX + (left ? -1 : 1), ly - 1); }
    for (let k = 0; k < 20; k++) { const tx = ix + 1 + rnd(iw - 2), ty = ly + rnd(3); if (get(tx, ty) === T_FLOOR && !nearDoor(tx, ty)) { addContainer('toolbox', tx, ty); break; } }
    // 貨場的大貨櫃（每個 1×4 格，用大型車輛的方式畫；有的並排兩個看起來像一大疊）
    const nearGate = (x, y) => (gSide === 's' ? y >= fy1 - 2 : gSide === 'w' ? x <= fx0 + 2 : x >= fx1 - 2) && along(x, y) >= ga - 1 && along(x, y) <= ga + 5;
    const boxOK = tiles => tiles.every(([x, y]) => get(x, y) === T_G && zone[y * W + x] === 6 && !nearDoor(x, y) && !nearGate(x, y) && !(y <= yS + 2 && y > yS));
    const putBox = (x, y, vert) => {
      const tiles = []; for (let i = 0; i < 4; i++) tiles.push(vert ? [x, y + i] : [x + i, y]);
      if (!boxOK(tiles)) return false;
      for (const [tx, ty] of tiles) set(tx, ty, T_BIG);
      const v = { kind: 'box', x, y, len: 4, vert, dir: Math.random() < .5 ? 1 : -1, col: rnd(4), open: Math.random() < .3 };
      bigCars.push(v);
      if (v.open) {                                                              // 門開著：門口那格可以搜（和貨車的貨櫃一樣）
        const ex = vert ? x : (v.dir > 0 ? x + 4 : x - 1), ey = vert ? (v.dir > 0 ? y + 4 : y - 1) : y;
        if (get(ex, ey) === T_G && !containers.some(c => c.tx === ex && c.ty === ey)) containers.push({ kind: 'cargo', name: CONTAINER_NAME.cargo, tx: ex, ty: ey, x: ex * TILE + 8, y: ey * TILE + 9, items: rollLoot('cargo'), found: 0, revealT: 0, opened: false });
        else v.open = false;
      }
      return true;
    };
    for (let k = 0, n = 0; k < 40 && n < ri(2, 3); k++) {                       // 南邊的貨場（橫放，有時疊兩排）
      const x = fx0 + 1 + rnd(fx1 - fx0 - 5), y = yS + 3 + rnd(Math.max(1, fy1 - yS - 4));
      if (putBox(x, y, false)) { n++; if (Math.random() < .5) putBox(x, y + 1, false) || putBox(x, y - 1, false); }
    }
    for (const sx of [fx0 + 1, fx1 - 1]) for (let k = 0, n = 0; k < 20 && n < ri(1, 2); k++) if (putBox(sx, fy0 + 2 + rnd(Math.max(1, bh - 4)), true)) n++;   // 兩側（直放，靠著鐵網）
    for (let k = 0; k < 2; k++) { const x = fx0 + 1 + rnd(fx1 - fx0 - 1), y = yS + 2 + rnd(Math.max(1, fy1 - yS - 2)); if (get(x, y) === T_G) addContainer('wcrate', x, y); }
    // 敵人：貨場有跳跳凝膠；倉庫裡有巨型晶殼獸（站在遠處射你）、吐彈凝膠、小吐彈凝膠
    for (let i = ri(2, 3); i > 0; i--) guard('dog', fx0 + 1, fy0 + 1, fx1 - fx0 - 1, fy1 - fy0 - 1, T_G);
    guard('heavy', ix, iy, iw, ih);
    for (let i = 0; i < 2; i++) guard('raider', ix, iy, iw, ih);
    for (let i = ri(2, 3); i > 0; i--) guard('spitlow', ix, iy, iw, ih);
    return gSide;
  }
  // ======================================================================
  // 第 182 項：新的小鎮生成（第一批）
  //   ① 主幹道：2～3 條貫穿地圖的路（3 格寬，直線＋45 度斜線），兩旁一格人行道
  //   ② 大型建築：超市、辦公室 ×2、警察局、倉庫、公園、加油站、停車場、工地——隨機找位置，彼此保持距離；正門前面先鋪一段路
  //   ③ 支線：從每一棟的「正門前的路」找路接到已經接好的路網（2 格寬；沿用已經有的路比較省、轉彎有代價、不能穿過建築）
  //   ④ 環：挑幾對「直線很近、沿路要繞很遠」的路接起來
  //   ⑤ 民房：一群一群放在路旁，不一定貼著路；從門口拉一條泥土小路接到最近的路
  //   ⑥ 菜園（地圖外圍、四周沒有路）、空地（倒塌的房子、營地、荒地）、樹林
  //   ⑦ 路燈沿著路放；路上的廢棄車只停在 3 格寬的橫向路上
  // ======================================================================
  function organicTown() {
    const occ = new Uint8Array(W * H);                       // 1：大型區域、2：民房、3：菜園／空地、4：正門前的路（可以接路）
    const inMap = (x, y, m = 2) => x >= m && y >= m && x < W - m && y < H - m;
    const spotXY = [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4], [W >> 1, 3], [W >> 1, H - 4]];
    const nearSpot = (x0, y0, x1, y1, m) => spotXY.some(([sx, sy]) => sx >= x0 - m && sx <= x1 + m && sy >= y0 - m && sy <= y1 + m);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) setZ(x, y, 2);
    const isRoad = (x, y) => x >= 0 && y >= 0 && x < W && y < H && zone[y * W + x] === 0 && get(x, y) !== T_WALL;
    const paintRoad = (x, y) => {
      if (!inMap(x, y, 1)) return; const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3) return;
      const v = get(x, y); if (v === T_G || v === T_TREE || v === T_BUSH) { set(x, y, T_G); setZ(x, y, 0); }
    };
    const brush = (x, y, w) => { const o = w === 3 ? -1 : 0; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) paintRoad(x + o + i, y + o + j); };
    // 兩點之間的「直線＋45 度」路線：先直走一半、再斜走、最後直走剩下的（不會一開始就斜一大段）
    const octLine = (x0, y0, x1, y1) => {
      const pts = [[x0, y0]]; let x = x0, y = y0; const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0), sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
      const diag = Math.min(ax, ay), str = Math.max(ax, ay) - diag, pre = str >> 1, horiz = ax > ay;
      for (let k = 0; k < pre; k++) { if (horiz) x += sx; else y += sy; pts.push([x, y]); }
      for (let k = 0; k < diag; k++) { x += sx; y += sy; pts.push([x, y]); }
      while (x !== x1 || y !== y1) { if (horiz) x += sx; else y += sy; pts.push([x, y]); }
      return pts;
    };
    // ① 主幹道
    const trunkBases = { h: [], v: [] };
    const mkTrunk = horiz => {
      const L = horiz ? W : H, other = horiz ? H : W, used = trunkBases[horiz ? 'h' : 'v'];
      let base = 0; for (let k = 0; k < 60; k++) { base = ri(24, other - 25); if (used.every(b => Math.abs(b - base) > 34) && (horiz || Math.abs(base - (W >> 1)) > 14)) break; }   // 直的不要經過上下兩邊中間的出生點候選位置
      used.push(base);
      const n = ri(2, 3), pts = [];
      for (let k = 0; k <= n + 1; k++) {
        const a = k === 0 ? 1 : k === n + 1 ? L - 2 : Math.round(k / (n + 1) * (L - 3)) + ri(-6, 6);
        const c = clamp(base + (k === 0 || k === n + 1 ? ri(-5, 5) : ri(-11, 11)), 8, other - 9);
        pts.push(horiz ? [a, c] : [c, a]);
      }
      const line = [];
      for (let k = 1; k < pts.length; k++) for (const [x, y] of octLine(...pts[k - 1], ...pts[k])) { brush(x, y, 3); const q = [(x + .5) * TILE, (y + .5) * TILE], l = line[line.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) line.push(q); }
      roadLines.push({ pts: line, w: 3 });                    // 第二批：記下中心線（畫黃線、斑馬線、輪胎痕用）
    };
    mkTrunk(true); mkTrunk(false); if (Math.random() < .6) mkTrunk(Math.random() < .5);
    const sidewalk = () => {                                  // 主幹道兩旁一格人行道
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (zone[y * W + x] !== 2 || occ[y * W + x] || get(x, y) !== T_G) continue;
        let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isRoad(x + dx, y + dy)) n++;
        if (n) setZ(x, y, 1);
      }
    };
    sidewalk();
    const net = new Uint8Array(W * H);                       // 已經接上路網的路
    for (let i = 0; i < W * H; i++) if (zone[i] === 0) net[i] = 1;
    // ② 大型建築（第 183 項：不只正面有路——正面一定有，另外 0～2 面也有；相鄰兩面的路在轉角接起來，變成 L 形或ㄇ字形）
    const fronts = [], strips = [];
    const side2 = () => Math.random() < .5 ? 'e' : 'w';
    const area = (k, w, h, sides = ['s'], pad = 0) => ({ k, w, h, sides, pad });
    const whSide = ['s', 'w', 'e'][rnd(3)];
    const list = [area('park', 27, 23, ['s', ['n', 'e', 'w'][rnd(3)]]),
      area('warehouse', Math.random() < .45 ? 42 : 27, 23, [...new Set([whSide, 's'])]),   // 倉庫：大門那一面＋南邊的裝卸區
      Math.random() < .5 ? area('police', 27, 23, ['s', side2()]) : area('police', 42, 10, ['s', side2()]), area('market', 27, 10, ['s', side2()], 1),
      area('office', 27, 10, ['s', side2()], 1), area('office', 27, 10, ['s', side2()], 1), area('gas', 12, 10, ['s', side2()]),
      area('lot', 12, 10, Math.random() < .3 ? ['s', side2()] : ['s']), area('constr', 12, 10, Math.random() < .3 ? ['s', side2()] : ['s'])];
    const blockInit = (lx, ly) => { for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) setZ(lx + x, ly + y, (x === 0 || y === 0 || x === 11 || y === 9) ? 1 : 2); };
    // 某一面的路（2 格寬），兩頭多出 2 格 → 相鄰兩面的路在轉角接得起來
    const stripOf = (F, s) => s === 's' ? [F[0] - 2, F[3] + 1, F[2] + 2, F[3] + 2] : s === 'n' ? [F[0] - 2, F[1] - 2, F[2] + 2, F[1] - 1]
                            : s === 'w' ? [F[0] - 2, F[1] - 2, F[0] - 1, F[3] + 2] : [F[2] + 1, F[1] - 2, F[2] + 2, F[3] + 2];
    for (const a0 of list) {
      // 放不下時：先把間距縮小（4 → 2 格），再換小一點的尺寸（大倉庫 42 → 27 寬；警察局換另一種形狀），最後只留正面那條路
      const variants = [[a0, 4], [a0, 2]];
      if (a0.k === 'warehouse' && a0.w > 27) variants.push([{ ...a0, w: 27 }, 2]);
      if (a0.k === 'police') variants.push([a0.w === 27 ? area('police', 42, 10, a0.sides) : area('police', 27, 23, a0.sides), 2]);
      variants.push([{ ...variants[variants.length - 1][0], sides: [a0.sides[0]] }, 2]);
      variants.push([variants[variants.length - 1][0], 1]);   // 第 182 項第四批：還是放不下 → 間距縮成 1 格（辦公室偶爾只蓋得出 1 棟）
      let done = false;
      for (const [a, SP] of variants) { if (done) break;
      for (let tries = 0; tries < (SP === 1 ? 3000 : 500); tries++) {   // 最後一種多試幾次
        const x0 = ri(4, W - 5 - a.w), y0 = ri(4, H - 5 - a.h), p = a.pad;
        const F = [x0 - p, y0 - p, x0 + a.w - 1 + p, y0 + a.h - 1 + p];   // 佔地（含人行道）
        const Rs = a.sides.map(s => stripOf(F, s));
        if (Rs.some(R => !inMap(R[0], R[1], 2) || !inMap(R[2], R[3], 2))) continue;
        if (nearSpot(F[0], F[1], F[2], F[3], 9)) continue;
        let ok = true;
        for (let y = F[1] - SP; y <= F[3] + SP && ok; y++) for (let x = F[0] - SP; x <= F[2] + SP && ok; x++) {
          if (!inMap(x, y, 0)) continue;
          const inF = x >= F[0] && x <= F[2] && y >= F[1] && y <= F[3];
          if (occ[y * W + x] === 1) ok = false;                                   // 和別的大型建築保持距離（中間可以是兩邊共用的路）
          else if (inF && (zone[y * W + x] === 0 || zone[y * W + x] === 1 || occ[y * W + x])) ok = false;   // 不壓到路、人行道、別棟的路
        }
        for (const R of Rs) for (let y = R[1]; y <= R[3] && ok; y++) for (let x = R[0]; x <= R[2] && ok; x++) { const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3) ok = false; }   // 路可以和別棟的路重疊（共用的街道）
        if (!ok) continue;
        for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++) { occ[y * W + x] = 1; set(x, y, T_G); }
        a.sides.forEach((s, k) => {
          const R = Rs[k];
          for (let y = R[1]; y <= R[3]; y++) for (let x = R[0]; x <= R[2]; x++) { occ[y * W + x] = 4; paintRoad(x, y); }
          const hz = s === 's' || s === 'n';
          strips.push({ R, hz }); fronts.push(R);
          roadLines.push({ pts: hz ? [[R[0] * TILE, (R[1] + 1) * TILE], [(R[2] + 1) * TILE, (R[1] + 1) * TILE]] : [[(R[0] + 1) * TILE, R[1] * TILE], [(R[0] + 1) * TILE, (R[3] + 1) * TILE]], w: 2 });
        });
        if (p) for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++) if (x === F[0] || x === F[2] || y === F[1] || y === F[3]) setZ(x, y, 1);   // 人行道
        if (a.k === 'park') {
          makePark(x0, y0, a.w, a.h);
          // 第 183 項：公園外圈不要石板，直接是草地（和外面的草皮自然地接起來）
          for (let y = y0; y < y0 + a.h; y++) for (let x = x0; x < x0 + a.w; x++) if ((x === x0 || y === y0 || x === x0 + a.w - 1 || y === y0 + a.h - 1) && zone[y * W + x] === 1) setZ(x, y, 3);
          parkGates(x0, y0, a.w, a.h, a.sides);                // 第 185 項：有路的那幾面各一個公園入口
        }
        else if (a.k === 'warehouse') makeWarehouse(x0, y0, a.w, a.h, [a.sides[0]]);
        else if (a.k === 'police') makePolice(x0, y0, a.w, a.h);
        else if (a.k === 'market') makeMarket(x0, y0, a.w, a.h);
        else if (a.k === 'office') makeOffice(x0, y0);
        else { blockInit(x0, y0); if (a.k === 'gas') makeGasStation(x0, y0); else if (a.k === 'lot') makeParkingLot(x0, y0); else makeConstruction(x0, y0); }
        done = true;
        break;
      }
      }
    }
    // ③ 支線：找路（Dijkstra；路的格子便宜、轉彎有代價、不穿過建築）
    const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const pass = (x, y) => { if (!inMap(x, y, 2)) return false; const o = occ[y * W + x]; if (o === 1 || o === 2 || o === 3) return false; const v = get(x, y); return v === T_G || v === T_TREE || v === T_BUSH; };
    const findPath = (sx, sy, goal, maxCost = 400) => {
      const N = W * H, cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), dir = new Int8Array(N).fill(-1);   // 要用 64 位元：32 位元存進去會被捨入，回頭比較時會誤以為有更短的路而跳過（找路失敗）
      const heap = [], push = (c, i) => { heap.push([c, i]); let k = heap.length - 1; while (k > 0) { const q = (k - 1) >> 1; if (heap[q][0] <= heap[k][0]) break; [heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const s = sy * W + sx; cost[s] = 0; push(0, s);
      while (heap.length) {
        const [c, i] = pop(); if (c > cost[i]) continue; if (c > maxCost) break;
        const x = i % W, y = i / W | 0;
        if (i !== s && goal(x, y)) { const out = []; for (let j = i; j !== -1; j = prev[j]) out.push([j % W, j / W | 0]); return out.reverse(); }
        for (let d = 0; d < 8; d++) {
          const nx = x + D8[d][0], ny = y + D8[d][1]; if (!pass(nx, ny)) continue;
          if (d >= 4 && (!pass(x + D8[d][0], y) || !pass(x, y + D8[d][1]))) continue;   // 斜走不能切過擋路的角
          const j = ny * W + nx;
          let nearB = 0; for (const [ax, ay] of D8) { const o = occ[(ny + ay) * W + nx + ax]; if (o === 1 || o === 2) nearB = 1; }
          const nc = c + (zone[j] === 0 ? .3 : 1) * (d >= 4 ? 1.414 : 1) + (dir[i] >= 0 && dir[i] !== d ? .9 : 0) + nearB * .6;
          if (nc < cost[j]) { cost[j] = nc; prev[j] = i; dir[j] = d; push(nc, j); }
        }
      }
      return null;
    };
    const paintPath = (path, w) => { for (const [x, y] of path) brush(x, y, w); };
    const markNet = () => {                                   // 從主幹道開始，沿著路找出「接得上」的所有路
      net.fill(0); const q = [];
      for (let i = 0; i < W * H; i++) if (zone[i] === 0 && trunkSeed[i]) { net[i] = 1; q.push(i); }
      while (q.length) { const i = q.pop(), x = i % W, y = i / W | 0; for (const [dx, dy] of D8) { const j = (y + dy) * W + x + dx; if (j < 0 || j >= W * H || net[j] || zone[j] !== 0 || get(x + dx, y + dy) === T_WALL) continue; net[j] = 1; q.push(j); } }
    };
    const trunkSeed = net.slice();
    // 近的先接（離路網越近越先拉，後面的可以接到前面拉好的支線）
    fronts.sort((A, B) => 0);
    for (const R of fronts) {
      markNet();
      const mx = (R[0] + R[2]) >> 1, my = (R[1] + R[3]) >> 1;
      if (net[my * W + mx]) continue;                         // 正門前的路剛好已經接上了
      const inR = (x, y) => x >= R[0] && x <= R[2] && y >= R[1] && y <= R[3];
      const path = findPath(mx, my, (x, y) => net[y * W + x] && !inR(x, y), 600);
      if (path) { paintPath(path, 2); roadLines.push({ pts: path.map(([x, y]) => [(x + 1) * TILE, (y + 1) * TILE]), w: 2 }); }
    }
    markNet();
    // 第 183 項：建築旁邊的路，兩頭往前延伸 8 格內如果碰到別條路，就直接接過去（變成連續的街道）
    for (const { R, hz } of strips) for (const dir of [-1, 1]) {
      const inR = (x, y) => x >= R[0] && x <= R[2] && y >= R[1] && y <= R[3];
      const cells = k => hz ? [[dir < 0 ? R[0] - k : R[2] + k, R[1]], [dir < 0 ? R[0] - k : R[2] + k, R[3]]] : [[R[0], dir < 0 ? R[1] - k : R[3] + k], [R[2], dir < 0 ? R[1] - k : R[3] + k]];
      for (let k = 1; k <= 8; k++) {
        const cs = cells(k);
        if (cs.some(([x, y]) => isRoad(x, y) && !inR(x, y))) {                  // 碰到別條路：把中間這幾格鋪起來
          for (let j = 1; j < k; j++) for (const [x, y] of cells(j)) paintRoad(x, y);
          if (k > 1) { const [a, b] = [cells(1)[0], cells(k - 1)[0]]; roadLines.push({ pts: hz ? [[a[0] * TILE + 8, (R[1] + 1) * TILE], [b[0] * TILE + 8, (R[1] + 1) * TILE]] : [[(R[0] + 1) * TILE, a[1] * TILE + 8], [(R[0] + 1) * TILE, b[1] * TILE + 8]], w: 2 }); }
          break;
        }
        if (cs.some(([x, y]) => !pass(x, y))) break;                            // 擋住了（建築、牆）：不延伸
      }
    }
    markNet();
    // ④ 環：挑幾對「直線距離 14～34 格、但沿路走超過 2.5 倍遠」的路接起來
    const roadDist = (s) => { const dist = new Int32Array(W * H).fill(-1), q = [s]; dist[s] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = i / W | 0; for (const [dx, dy] of D8.slice(0, 4)) { const j = (y + dy) * W + x + dx; if (dist[j] < 0 && zone[j] === 0 && get(x + dx, y + dy) !== T_WALL) { dist[j] = dist[i] + 1; q.push(j); } } } return dist; };
    const roadTiles = []; for (let i = 0; i < W * H; i++) if (zone[i] === 0 && inMap(i % W, i / W | 0, 4)) roadTiles.push(i);
    for (let made = 0, tries = 0; made < ri(2, 4) && tries < 40; tries++) {
      const a = roadTiles[rnd(roadTiles.length)], dist = roadDist(a), ax = a % W, ay = a / W | 0;
      let best = null;
      for (let k = 0; k < 300; k++) {
        const b = roadTiles[rnd(roadTiles.length)], bx = b % W, by = b / W | 0, e = Math.hypot(bx - ax, by - ay);
        if (e < 14 || e > 34) continue;
        if (dist[b] < 0 || dist[b] > 2.5 * e) { if (!best || e < best.e) best = { b, e }; }
      }
      if (!best) continue;
      const path = findPath(ax, ay, (x, y) => y * W + x === best.b, 80);
      if (path && path.length < best.e * 1.6) { paintPath(path, 2); roadLines.push({ pts: path.map(([x, y]) => [(x + 1) * TILE, (y + 1) * TILE]), w: 2 }); made++; }
    }
    // ⑤ 民房：一群一群放在路旁（4～7 棟一群），不一定貼著路
    const houses = [];
    const houseOK = (hx, hy, bw, bh) => {
      if (!inMap(hx - 2, hy - 2, 3) || !inMap(hx + bw + 1, hy + bh + 1, 3) || nearSpot(hx, hy, hx + bw - 1, hy + bh - 1, 8)) return false;
      for (let y = hy - 2; y < hy + bh + 2; y++) for (let x = hx - 2; x < hx + bw + 2; x++) {
        const inB = x >= hx && x < hx + bw && y >= hy && y < hy + bh;
        if (occ[y * W + x] && occ[y * W + x] !== 4) return false;
        if (zone[y * W + x] === 0 && (inB || (x >= hx - 1 && x <= hx + bw && y >= hy - 1 && y <= hy + bh))) return false;   // 不壓到路，也不緊貼著路的邊（留一格）
        if (inB && get(x, y) !== T_G) return false;
      }
      return true;
    };
    const want = ri(16, 21);
    for (let cl = 0; cl < 12 && houses.length < want; cl++) {
      const seed = roadTiles[rnd(roadTiles.length)], sx = seed % W, sy = seed / W | 0;
      for (let n = ri(4, 7), tries = 0; n > 0 && tries < 60 && houses.length < want; tries++) {
        const bw = ri(6, 9), bh = ri(5, 7), hx = sx + ri(-16, 16), hy = sy + ri(-14, 14);
        if (!houseOK(hx, hy, bw, bh)) continue;
        building(hx, hy, bw, bh, 'house'); furnishHouse(hx, hy, bw, bh);
        for (let y = hy; y < hy + bh; y++) for (let x = hx; x < hx + bw; x++) occ[y * W + x] = 2;
        houses.push(buildings[buildings.length - 1]); n--;
      }
    }
    // 民房的泥土小路：從一個門口往外，找路接到最近的路（只把草地改成泥土，不改馬路）
    for (const b of houses) {
      const ds = [...doors].map(s => s.split(',').map(Number)).filter(([x, y]) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h && (x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1));
      if (!ds.length) continue;
      const [dx0, dy0] = ds[0], ox = dx0 === b.x ? -1 : dx0 === b.x + b.w - 1 ? 1 : 0, oy = dy0 === b.y ? -1 : dy0 === b.y + b.h - 1 ? 1 : 0;
      const sx = dx0 + ox, sy = dy0 + oy; if (!pass(sx, sy)) continue;
      const path = findPath(sx, sy, (x, y) => zone[y * W + x] === 0, 40);
      if (path) for (const [x, y] of path) if (zone[y * W + x] === 2 || zone[y * W + x] === 1 && !isRoad(x, y)) { if (zone[y * W + x] === 2) setZ(x, y, 7); }
    }
    // ⑥ 菜園（只有 1 個，地圖外圍、四周 4 格內沒有路）
    // 第 182 項第四批：原本約一半的地圖放不下（外圍常常有路）→ 放不下時改小一點、可以離邊緣遠幾格、和路只要隔 2 格
    for (let tries = 0; tries < 1200; tries++) {
      const relax = tries >= 200, horiz = Math.random() < .5, w = horiz ? (relax ? 22 : 27) : 12, h = horiz ? 10 : (relax ? 19 : 23), e = relax ? ri(3, 8) : 3, RD = relax ? 2 : 4;
      const x0 = horiz ? ri(4, W - 5 - w) : (Math.random() < .5 ? e : W - e - w), y0 = horiz ? (Math.random() < .5 ? e : H - e - h) : ri(4, H - 5 - h);
      if (nearSpot(x0, y0, x0 + w - 1, y0 + h - 1, 7)) continue;
      let ok = true;
      for (let y = y0 - RD; y < y0 + h + RD && ok; y++) for (let x = x0 - RD; x < x0 + w + RD && ok; x++) { if (!inMap(x, y, 0)) continue; if (occ[y * W + x] || zone[y * W + x] === 0 || (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h && get(x, y) !== T_G)) ok = false; }
      if (!ok) continue;
      makeGarden(x0, y0, w, h, () => true);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) occ[y * W + x] = 3;
      break;
    }
    // 空地：倒塌的房子、臨時營地、荒地（12×10 的空間，6～9 個）
    for (let n = ri(10, 13), tries = 0; n > 0 && tries < 500; tries++) {   // 第 182 項第四批：6～9 → 10～13 塊（空草地太多、箱子比舊地圖少 3 成）
      const x0 = ri(3, W - 15), y0 = ri(3, H - 13);
      if (nearSpot(x0, y0, x0 + 11, y0 + 9, 6)) continue;
      let ok = true; for (let y = y0 - 1; y < y0 + 11 && ok; y++) for (let x = x0 - 1; x < x0 + 13 && ok; x++) if (occ[y * W + x] || zone[y * W + x] !== 2 || get(x, y) !== T_G) ok = false;
      if (!ok) continue;
      makeLot(x0, y0); for (let y = y0; y < y0 + 10; y++) for (let x = x0; x < x0 + 12; x++) occ[y * W + x] = 3; n--;
    }
    // 樹林：一叢一叢（離路、建築、出生點遠一點）
    for (let k = 0; k < 65; k++) {                            // 第 182 項第四批：40 → 65 叢
      const cx = ri(4, W - 5), cy = ri(4, H - 5); if (nearSpot(cx, cy, cx, cy, 6)) continue;
      for (let n = ri(2, 5); n > 0; n--) {
        const x = cx + ri(-2, 2), y = cy + ri(-2, 2);
        let ok = get(x, y) === T_G && zone[y * W + x] === 2 && !occ[y * W + x];
        for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2 && ok; dx++) { const o = occ[(y + dy) * W + x + dx]; if (isRoad(x + dx, y + dy) || o === 1 || o === 2) ok = false; }
        if (ok) set(x, y, T_TREE);
      }
    }
    // 第 182 項第四批：戶外的木箱（舊的方格地圖有很多放在「被拿掉的路段」上，新地圖沒有 → 箱子少了約 3 成）
    //   民房的後院：每棟 55% 放一個（屋外 1～3 格的草地／泥土）；其他散落在建築附近（8 格內）的空地上，不放在空曠田野的正中間
    const outdoor = (x, y) => get(x, y) === T_G && [2, 7].includes(zone[y * W + x]) && !furn[y * W + x] && !doors.has(x + ',' + y) && !containers.some(c => Math.abs(c.tx - x) + Math.abs(c.ty - y) < 3) && !nearSpot(x, y, x, y, 5);
    for (const b of houses) {
      if (Math.random() > .55) continue;
      for (let k = 0; k < 30; k++) {
        const s = rnd(4), d = ri(1, 3), x = s === 0 ? b.x - d : s === 1 ? b.x + b.w - 1 + d : b.x + rnd(b.w), y = s === 2 ? b.y - d : s === 3 ? b.y + b.h - 1 + d : b.y + rnd(b.h);
        if ((s < 2 ? y >= b.y && y < b.y + b.h : true) && outdoor(x, y)) { addContainer(Math.random() < .8 ? 'crate' : 'cabinet', x, y); break; }
      }
    }
    for (let n = ri(16, 20), k = 0; n > 0 && k < 2000; k++) {
      const x = ri(3, W - 4), y = ri(3, H - 4);
      if (!outdoor(x, y) || !buildings.some(b => x >= b.x - 8 && x < b.x + b.w + 8 && y >= b.y - 8 && y < b.y + b.h + 8)) continue;
      addContainer('crate', x, y); n--;
    }
    sidewalk();                                               // 支線、環接好之後，再補一次路旁的人行道（只補在草地上）
    // 鎮暴警察：從超市、辦公室、公園裡隨機挑 2 個地方
    riotSpots.sort(() => Math.random() - .5).slice(0, 2).forEach(placeRiot);
    // ⑦ 路燈：沿著路，每盞至少隔 9 格；只放在緊鄰馬路的格子
    const cand = [];
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      if (get(x, y) !== T_G || zone[y * W + x] === 0 || occ[y * W + x] === 2) continue;
      if (!(isRoad(x - 1, y) || isRoad(x + 1, y) || isRoad(x, y - 1) || isRoad(x, y + 1))) continue;
      if (noLamp.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) continue;
      cand.push([x, y]);
    }
    cand.sort(() => Math.random() - .5);
    const placed = [];
    for (const [x, y] of cand) {
      if (placed.some(([px, py]) => Math.abs(px - x) < 9 && Math.abs(py - y) < 9)) continue;
      placed.push([x, y]);
      const r = Math.random(), mode = r < .4 ? 'off' : r < .65 ? 'faulty' : 'on';   // 第 192 項：壞掉 40%、故障（閃爍＋噴電光）25%、正常亮 35%
      lamps.push({ x: x * TILE + 8, y: y * TILE + 8, mode, seed: Math.random() * 100 });
    }
    // 路上的廢棄車：只停在 3 格寬、橫向的路中間（不會把 2 格寬的支線堵死）
    for (let i = 0, n = 0; i < 300 && n < 30; i++) {
      const x = ri(3, W - 5), y = ri(3, H - 4);
      if (![0, 1].every(d => isRoad(x + d, y) && isRoad(x + d, y - 1) && isRoad(x + d, y + 1)) || !isRoad(x - 1, y) || !isRoad(x + 2, y)) continue;
      if (get(x, y) !== T_G || get(x + 1, y) !== T_G) continue;
      putCar(x, y); n++;
    }
  }
  // ---- 第 157 項：警察局（2×2 或 3×1 個街區）----
  //   主建築（大廳＋服務台＋等候椅、辦公區、槍械室、證物室、往 2F 宿舍和地下室拘留室的樓梯）＋警車停車場（矮牆＋鐵欄杆圍起來，正門有拒馬）
  //   2F 宿舍、地下室在「二樓／地下室」那一段另外蓋（樓梯間的位置先在這裡留好：b.wellSpots）
  function makePolice(x0, y0, w, h) {
    const four = h > 12;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      setZ(x, y, edge ? 1 : 5); set(x, y, T_G); furn[y * W + x] = 0;
    }
    noLamp.push([x0, y0, x0 + w - 1, y0 + h - 1]); noBarrier.push([x0, y0, x0 + w - 1, y0 + h - 1]);
    // 主建築：2×2 → 上面一整排（寬 w、高 12）；3×1 → 左邊 26 格寬、整個街區高
    const bx = x0, by = y0, bw = four ? w : 26, bh = four ? 12 : h;
    building(bx, by, bw, bh, 'police');
    const b = buildings[buildings.length - 1];
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    const door2 = (x, y, ox, oy) => { for (const [dx, dy] of oy ? [[0, 0], [1, 0]] : [[0, 0], [0, 1]]) { set(x + dx, y + dy, T_FLOOR); doors.add((x + dx) + ',' + (y + dy)); if (get(x + dx + ox, y + dy + oy) !== T_FLOOR) set(x + dx + ox, y + dy + oy, T_G); } };
    const mainX = bx + (bw >> 1) - 1;
    if (by + bh < H - 1) door2(mainX, by + bh - 1, 0, 1);                    // 正門（南邊）
    if (four) door2(Math.random() < .5 ? bx : bx + bw - 1, iy + ih - 3, Math.random() < .5 ? -1 : 1, 0);   // 側門
    else door2(bx + bw - 1, iy + ih - 3, 1, 0);                               // 3×1：東邊的門通往停車場
    // 槍械室（左上角）、證物室（右上角）：5×4 的小房間
    innerWall(ix + 5, iy, ix + 5, iy + 4); innerWall(ix, iy + 4, ix + 5, iy + 4); innerDoor(ix + 2, iy + 4, ix + 3, iy + 4);
    furnIf(ix + 1, iy, 3, 1, FURN.GUN_RACK); contIf('gunlocker', ix, iy + 1); if (Math.random() < .6) contIf('gunlocker', ix + 4, iy + 1);
    const ex = ix + iw - 5;
    innerWall(ex - 1, iy, ex - 1, iy + 4); innerWall(ex - 1, iy + 4, ix + iw - 1, iy + 4); innerDoor(ex + 1, iy + 4, ex + 2, iy + 4);
    furnIf(ex + 1, iy, 3, 1, FURN.SHELF); for (let k = ri(2, 3); k > 0; k--) contIf('evidence', ex + rnd(5), iy + 1 + rnd(2));
    b.wellSpots = [{ c0: ix + 6, r0: iy }, { c0: ex - 6, r0: iy }];            // 往 2F、往地下室的樓梯間（5×5）
    // 大廳：服務台（長櫃台）＋等候椅；辦公區：辦公桌、檔案櫃（不擋到樓梯間）
    const ly = iy + ih - 3;
    furnIf(mainX - 1, ly, 4, 1, FURN.REGISTER); contIf('desk', mainX + rnd(2), ly - 1);
    for (const sx of [ix + 1, ix + iw - 3]) furnIf(sx, iy + ih - 1, 2, 1, FURN.BENCH);
    for (let k = 0; k < 4; k++) { const dx = ix + 1 + rnd(iw - 3), dy = iy + 6 + rnd(Math.max(1, ih - 8)); if (Math.abs(dx - mainX) > 3 && furnIf(dx, dy, 2, 1, FURN.DESK) && Math.random() < .6) contIf('desk', dx + rnd(2), dy + 1); }
    for (let k = 0; k < 2; k++) contIf('filing', ix + rnd(iw), iy + 5 + rnd(Math.max(1, ih - 6)));
    // 停車場（矮牆＋鐵欄杆圍起來）
    const px0 = four ? x0 + 1 : bx + bw, py0 = four ? by + bh : y0 + 1, px1 = x0 + w - 2, py1 = y0 + h - 2;
    const gateW = 4, gateX = px0 + 2 + rnd(Math.max(1, px1 - px0 - gateW - 3));   // 第 171 項：正門的位置隨機（不一定在中間）
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const edge = four ? x === px0 || x === px1 || y === py1 : x === px1 || y === py1 || y === py0;   // 3×1：靠建築那一邊不圍（建築的側門直接通到停車場）
      if (!edge || get(x, y) !== T_G) continue;
      if (y === py1 && x >= gateX && x < gateX + gateW) continue;                // 正門
      putFurn(x, y, 1, 1, FURN.POLICE_FENCE);
    }
    const side = four ? (Math.random() < .5 ? px0 : px1) : px1, sy = py0 + 2 + rnd(Math.max(1, py1 - py0 - 4));   // 側面的小門
    for (const yy of [sy]) if (get(side, yy) === T_FURN) { set(side, yy, T_G); furn[yy * W + side] = 0; }
    putFurn(gateX, py1, 1, 1, FURN.BARRICADE); if (Math.random() < .6) putFurn(gateX + gateW - 1, py1, 1, 1, FURN.JERSEY);   // 正門的拒馬、護欄（只擋一半）
    // 警車：停在停車場裡（黑白車身、車頂警示燈；有的燈還在閃）
    for (let k = 0, n = 0; k < 40 && n < ri(2, 4); k++) {
      const cx = px0 + 1 + rnd(Math.max(1, px1 - px0 - 2)), cy = py0 + 1 + rnd(Math.max(1, py1 - py0 - 2));
      if (get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !nearDoor(cx, cy) && !nearDoor(cx + 1, cy) && cy !== py1 - 1) { putCar(cx, cy); const c = cars[cars.length - 1]; c.police = true; c.flash = Math.random() < .5; n++; }
    }
    // 敵人：只有吐彈凝膠系（停車場、門口：小吐彈凝膠；1F：吐彈凝膠＋小吐彈凝膠）
    for (let i = ri(2, 3); i > 0; i--) guard('spitlow', px0 + 1, py0 + 1, Math.max(1, px1 - px0 - 1), Math.max(1, py1 - py0 - 1), T_G);
    for (let i = 0; i < 2; i++) guard('raider', ix, iy + 5, iw, Math.max(1, ih - 5));
    for (let i = ri(1, 2); i > 0; i--) guard('spitlow', ix, iy + 5, iw, Math.max(1, ih - 5));
    policeArea.push([x0 - 2, y0 - 2, x0 + w + 1, y0 + h + 1]);
  }
  // 小木屋：一房（床）或隔出一間儲藏間（放箱子）
  function furnishCabin(bx, by, bw, bh) {
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    if (iw >= 5 && Math.random() < .5) {
      const wx = ix + iw - 2; innerWall(wx, iy, wx, iy + ih - 1); innerDoor(wx, iy + (ih >> 1));
      for (let k = 0; k < 2; k++) contIf('crate', wx + 1, iy + rnd(ih));
    } else furnIf(ix, iy, 2, 1, FURN.BED);
  }
  // 加油站（1 個街區）：水泥地、加油機兩排、一間便利商店（貨架、收銀台），有 1 個掠奪者守著
  function makeGasStation(lx, ly) {
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 6);
    building(lx + 5, ly + 1, 6, 5, 'shop');
    if (canFurn(lx + 6, ly + 2, 3, 1)) { putFurn(lx + 6, ly + 2, 3, 1, FURN.SHELF); addContainer('shelf', lx + 6 + rnd(3), ly + 3); }   // 不擋門口才放
    if (canFurn(lx + 9, ly + 4, 1, 1)) putFurn(lx + 9, ly + 4, 1, 1, FURN.REGISTER);
    addContainer('register', lx + 8, ly + 4);
    for (const px of [lx + 2, lx + 5, lx + 8]) putFurn(px, ly + 7, 1, 1, FURN.GAS_PUMP);   // 加油機
    if (Math.random() < .7) putCar(lx + 2, ly + 3);              // 停在加油機旁的廢棄車
    guard('raider', lx + 1, ly + 6, 10, 2, T_G);
  }
  // 大停車場（1 個街區）：一排排停車格，停了很多廢棄車（掩體多，但物資少）
  // 第 123 項：車道是直的（車子的圖是橫的，車頭朝車道停）
  //   第 lx+1～2 列：停車格（朝右）｜lx+3～4：車道（往上）｜lx+5～6：停車格（朝左）｜lx+7～8：停車格（朝右，和左邊背對背）｜lx+9～10：車道（往下）
  //   中間背對背那兩列的最上面：花圃＋繳費機；兩條車道的上下兩端接人行道（出入口）
  function makeParkingLot(lx, ly) {
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 5);
    putFurn(lx + 5, ly + 1, 3, 1, FURN.PLANTER); putFurn(lx + 8, ly + 1, 1, 1, FURN.PAY_MACHINE);   // 花圃、繳費機
    const stalls = [];
    for (let y = ly + 1; y <= ly + 8; y++) stalls.push([lx + 1, y, 1]);      // [左邊那格的 x, y, 車頭方向]
    for (let y = ly + 2; y <= ly + 8; y++) { stalls.push([lx + 5, y, -1]); stalls.push([lx + 7, y, 1]); }
    const empty = [];
    for (const [x, y, d] of stalls) { if (Math.random() < .45 && get(x, y) === T_G && get(x + 1, y) === T_G) putCar(x, y, d); else empty.push([x, y]); }
    const lot = { lx, ly, stalls, handicap: [lx + 1, ly + 8] };             // 靠出入口的那一格是身障車位
    parkLots.push(lot);
    if (empty.length && Math.random() < .6) { const [x, y] = empty[rnd(empty.length)]; addContainer('crate', x + rnd(2), y); }
  }
  // 廢棄工地（1 個街區）：泥土地、蓋到一半的牆（沒有屋頂）、建材堆
  function makeConstruction(lx, ly) {
    for (let y = ly + 1; y < ly + 9; y++) for (let x = lx + 1; x < lx + 11; x++) setZ(x, y, 7);
    const bx = lx + 2, by = ly + 2, bw = 7, bh = 5;                  // 蓋到一半的建築：外牆有一半沒砌
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
      if (edge && Math.random() < .55) set(x, y, T_WALL);
    }
    for (let k = 0; k < 2; k++) { const x = lx + 1 + rnd(8), y = Math.random() < .5 ? ly + 1 : ly + 8; if (areaIs(x, y, 2, 1, T_G)) putFurn(x, y, 2, 1, FURN.LUMBER); }   // 建材堆
    for (let k = 0; k < 2; k++) addContainer('crate', bx + 1 + rnd(bw - 2), by + 1 + rnd(bh - 2));
  }
  // ---- 第 169 項：菜園（2×1 或 1×2 個街區，中間的馬路也變成田）----
  //   外圈人行道 → 一圈矮木籬笆（擋路，留 2～3 個 2 格寬的缺口）→ 一大片田（田埂＋枯掉的作物）、1～2 個稻草人（走得過去）、一角一間小工具棚（裡面一個木箱）
  function makeGarden(x0, y0, w, h, prot = () => false) {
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
  }
  // ---- 第 161 項：空地（一個街區），4 種隨機挑一種 ----
  //   荒廢空地（樹、雜草）／倒塌的房子（地基、斷牆、碎磚堆）／菜園（田埂、枯掉的作物、稻草人、小工具棚）／臨時營地（帳篷、營火）
  function makeLot(lx, ly) {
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
      for (let i = 0; i < 3; i++) set(lx + ri(1, 10), ly + (Math.random() < .5 ? 1 : 8), T_TREE);
    }
  }
  // 民房：床、流理台、冰箱
  // 民房：4 種格局隨機挑一種
  function furnishHouse(bx, by, bw, bh) {
    const ix = bx + 1, iy = by + 1, iw = bw - 2, ih = bh - 2;
    const kitchen = () => { const kx = ix + iw - 2, ky = iy + ih - 1; if (furnIf(kx, ky, 2, 1, FURN.SINK) && Math.random() > .6) contIf('fridge', kx - 1, ky); };
    let v = rnd(4);
    if (v === 1 && iw < 5) v = 0;
    if (v === 2 && ih < 4) v = 0;
    if (v === 0) { furnIf(ix, iy, 2, 1, FURN.BED); kitchen(); }     // A：一房（床＋廚房）
    else if (v === 1) {                                       // B：兩房：內牆隔出臥室和客廳
      const wx = ix + (iw >> 1); innerWall(wx, iy, wx, iy + ih - 1);
      const dy = iy + (ih >> 1) - (ih >= 4 ? 1 : 0); innerDoor(wx, dy, wx, dy + (ih >= 4 ? 1 : 0));
      furnIf(ix, iy, 2, 1, FURN.BED);                                // 臥室：床
      furnIf(wx + 1, iy, 2, 1, FURN.SOFA); furnIf(ix + iw - 1, iy + ih - 1, 1, 1, FURN.ROUND_TABLE);   // 客廳：沙發、小桌子
      if (Math.random() > .5) contIf('cabinet', ix, iy + ih - 1);
    } else if (v === 2) {                                     // C：長條形：上面是浴室，下面是客廳
      innerWall(ix, iy + 1, ix + iw - 1, iy + 1);
      const dx = ix + rnd(Math.max(1, iw - 1)); innerDoor(dx, iy + 1, Math.min(dx + 1, ix + iw - 1), iy + 1);
      furnIf(ix, iy, 2, 1, FURN.BATHTUB);                               // 浴缸
      if (Math.random() > .4) contIf('cabinet', ix + iw - 1, iy);   // 浴室櫃
      furnIf(ix, iy + ih - 1, 2, 1, FURN.SOFA); furnIf(ix + iw - 1, iy + 2, 1, 1, FURN.BOOKCASE);   // 沙發、書櫃
      if (Math.random() > .4) contIf('cabinet', ix + iw - 2, iy + 2);
    } else {                                                  // D：被翻亂的屋子：櫃子倒在地上、外牆破一個洞
      furnIf(ix, iy, 2, 1, FURN.BED); kitchen();
      for (let k = 0; k < 2; k++) contIf('cabinet', ix + 1 + rnd(Math.max(1, iw - 2)), iy + 1 + rnd(Math.max(1, ih - 2)));   // 在房間中間 → 畫成倒下的
      const hx = bx + 1 + rnd(bw - 2); if (get(hx, by + bh - 1) === T_WALL) { set(hx, by + bh - 1, T_FLOOR); doors.add(hx + ',' + (by + bh - 1)); if (get(hx, by + bh) !== T_FLOOR) set(hx, by + bh, T_G); }   // 牆上的破洞
    }
  }

  let camp = null;
  let makeLine = null;                                         // 小鎮：畫一道封鎖線的方法（等撤離點選好再畫，第 139 項）
  if (theme === 'town' && !ORGANIC) {                         // 舊的方格生成（網址加 ?grid 才會用，第 182 項）
    // 小鎮：10x5 的街區，街區之間是馬路。每個街區外圈是人行道
    const LX = gx => 2 + gx * ROAD_PX, LY = gy => 2 + gy * ROAD_PY;   // 街區左上角（中間隔一條 3 格寬的馬路）
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++)
      for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) setZ(LX(gx) + x, LY(gy) + y, (x === 0 || y === 0 || x === 11 || y === 9) ? 1 : 2);
    makePark(LX(2), LY(1), 12 + ROAD_PX, 10 + ROAD_PY);        // 公園佔 2x2 個街區（中間原本的馬路也是公園）
    makeMarket(LX(4), LY(3), 12 + ROAD_PX, 10);               // 超市佔 2 個街區
    const used = new Set(['2,1', '3,1', '2,2', '3,2', '4,3', '5,3']), free = [];
    // 第 176 項：「受保護的路段」——大門正前方的那段路（含兩頭的路口），隨機拿掉路段、菜園四周改草地都不會動到它
    const protectSeg = new Set(['H4,3', 'H5,3']);              // 超市的正門（南邊）
    const segRect = key => { const V = key[0] === 'V', [gx, gy] = key.slice(1).split(',').map(Number);
      return V ? [LX(gx) + 12, LY(gy) - RW, LX(gx) + 11 + RW, LY(gy) + 9 + RW] : [LX(gx) - RW, LY(gy) + 10, LX(gx) + 11 + RW, LY(gy) + 9 + RW]; };
    const isProtTile = (x, y) => [...protectSeg].some(k => { const [a, b, c, d] = segRect(k); return x >= a && x <= c && y >= b && y <= d; });
    // 佔好幾個街區的區域（第 158、159 項）：找一塊 nx×ny 個街區都還沒用的地方；不要壓到出生點／撤離點的候選位置（地圖四個角、上下兩邊的中間）
    const spotXY = [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4], [W >> 1, 3], [W >> 1, H - 4]];
    const takeBlocks = (nx, ny, okFn = () => true) => {
      const cand = [];
      for (let gy = 0; gy + ny <= ROWS; gy++) for (let gx = 0; gx + nx <= COLS; gx++) {
        let ok = okFn(gx, gy);
        for (let j = 0; j < ny && ok; j++) for (let i = 0; i < nx && ok; i++) if (used.has((gx + i) + ',' + (gy + j))) ok = false;
        const x0 = LX(gx) - 5, y0 = LY(gy) - 5, x1 = LX(gx + nx - 1) + 16, y1 = LY(gy + ny - 1) + 14;
        if (ok && spotXY.some(([sx, sy]) => sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1)) ok = false;
        if (ok) cand.push([gx, gy]);
      }
      if (!cand.length) return null;
      const [gx, gy] = cand[rnd(cand.length)];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) used.add((gx + i) + ',' + (gy + j));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx - 1; i++) preGone.push('V' + (gx + i) + ',' + (gy + j));   // 中間的馬路變成這個區域的地
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx; i++) preGone.push('H' + (gx + i) + ',' + (gy + j));
      return [gx, gy];
    };
    const preGone = [];
    { // 廢棄大倉庫：2×2 或 3×2 個街區；鐵捲門朝南，所以南邊要接一條馬路（不能在最下面一排）
      let nx = Math.random() < .45 ? 3 : 2;
      let at = takeBlocks(nx, 2, (gx, gy) => gy + 2 < ROWS);
      if (!at && nx === 3) { nx = 2; at = takeBlocks(2, 2, (gx, gy) => gy + 2 < ROWS); }
      if (at) {
        // 第 176 項：大門只開在「外面那段路存在」的邊（西邊、東邊要不是地圖邊緣）；開了之後那一邊的路段全部受保護
        const [gx, gy] = at, segs = { s: [...Array(nx).keys()].map(i => 'H' + (gx + i) + ',' + (gy + 1)),
          w: gx > 0 ? [0, 1].map(j => 'V' + (gx - 1) + ',' + (gy + j)) : null, e: gx + nx < COLS ? [0, 1].map(j => 'V' + (gx + nx - 1) + ',' + (gy + j)) : null };
        const allowed = ['s', 'w', 'e'].filter(s => segs[s] && !segs[s].some(k => preGone.includes(k)));
        const gSide = makeWarehouse(LX(gx), LY(gy), nx * ROAD_PX - RW, 2 * ROAD_PY - RW, allowed.length ? allowed : ['s']);
        for (const k of segs[gSide] || segs.s) protectSeg.add(k);
      }
    }
    { // 第 157 項：警察局：2×2（4 個街區）或橫的 3×1（3 個街區）；正門朝南，所以南邊要接一條馬路（第 176 項：受保護）
      const four = Math.random() < .5;
      let at = four ? takeBlocks(2, 2, (gx, gy) => gy + 2 < ROWS) : takeBlocks(3, 1, (gx, gy) => gy + 1 < ROWS);
      if (at) {
        makePolice(LX(at[0]), LY(at[1]), four ? 2 * ROAD_PX - RW : 3 * ROAD_PX - RW, four ? 2 * ROAD_PY - RW : 10);
        for (let i = 0; i < (four ? 2 : 3); i++) protectSeg.add('H' + (at[0] + i) + ',' + (at[1] + (four ? 1 : 0)));
      }
    }
    for (let k = 0; k < 2; k++) {                             // 2 棟辦公室（各佔橫的 2 個街區）；第 176 項：正門在南邊 → 不放最下面一排、南邊的路受保護
      const at = takeBlocks(2, 1, (gx, gy) => gy + 1 < ROWS && !preGone.includes('H' + gx + ',' + gy) && !preGone.includes('H' + (gx + 1) + ',' + gy));
      if (at) { makeOffice(LX(at[0]), LY(at[1])); protectSeg.add('H' + at[0] + ',' + at[1]); protectSeg.add('H' + (at[0] + 1) + ',' + at[1]); }
    }
    {                                                         // 第 169 項：菜園，2×1 或 1×2 個街區；第 177 項：一張地圖只有 1 個
      // 第 176 項：只放在地圖最外圍（碰到地圖邊緣的街區）
      let horiz = Math.random() < .5, nx = horiz ? 2 : 1, ny = horiz ? 1 : 2;
      // 整塊都要在最外面一圈：橫的（2×1）只能貼著上、下邊；直的（1×2）只能貼著左、右邊；放不下就換另一個方向再找一次
      const edgeOK = (gx, gy) => horiz ? (gy === 0 || gy + ny === ROWS) : (gx === 0 || gx + nx === COLS);
      let at = takeBlocks(nx, ny, edgeOK);
      if (!at) { horiz = !horiz; nx = horiz ? 2 : 1; ny = horiz ? 1 : 2; at = takeBlocks(nx, ny, edgeOK); }
      if (at) {
      // 第 175 項：菜園四周的路段（上下左右緊鄰的馬路）也一起拿掉 → 變成一大片草地（不再被「拿掉路段」重新鋪成別的地面）；受保護的不拿
      const [gx0, gy0] = at, ring = [];
      for (let j = 0; j < ny; j++) { if (gx0 > 0) ring.push('V' + (gx0 - 1) + ',' + (gy0 + j)); if (gx0 + nx - 1 < COLS - 1) ring.push('V' + (gx0 + nx - 1) + ',' + (gy0 + j)); }
      for (let i = 0; i < nx; i++) { if (gy0 > 0) ring.push('H' + (gx0 + i) + ',' + (gy0 - 1)); if (gy0 + ny - 1 < ROWS - 1) ring.push('H' + (gx0 + i) + ',' + (gy0 + ny - 1)); }
      for (const kk of ring) if (!protectSeg.has(kk)) preGone.push(kk);
      makeGarden(LX(gx0), LY(gy0), horiz ? 2 * ROAD_PX - RW : 12, horiz ? 10 : 2 * ROAD_PY - RW, isProtTile);
      }
    }
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) if (!used.has(gx + ',' + gy)) free.push([gx, gy]);
    free.sort(() => Math.random() - .5);
    // 第 176 項：加油站、停車場——南邊要有路（出入口），那段路受保護
    const takeFree = () => { const i = free.findIndex(([gx, gy]) => gy + 1 < ROWS && !preGone.includes('H' + gx + ',' + gy)); const [gx, gy] = free.splice(i >= 0 ? i : 0, 1)[0]; if (gy + 1 < ROWS) protectSeg.add('H' + gx + ',' + gy); return [gx, gy]; };
    // 比較空曠的區域：拉長移動距離，但物資不多
    { const [gx, gy] = takeFree(); makeGasStation(LX(gx), LY(gy)); }
    { const [gx, gy] = takeFree(); makeParkingLot(LX(gx), LY(gy)); }
    { const [gx, gy] = free.shift(); makeConstruction(LX(gx), LY(gy)); }
    for (const [gx, gy] of free) {                            // 其他：第 161 項：約 34% 蓋民房、66% 是各種空地（民房數量減少一半）
      const lx = LX(gx), ly = LY(gy);
      if (Math.random() < .66) { makeLot(lx, ly); continue; }
      const bw = ri(6, 10), bh = ri(5, 8), bx = lx + 1 + rnd(10 - bw + 1), by = ly + 1 + rnd(8 - bh + 1);
      building(bx, by, bw, bh, 'house');
      furnishHouse(bx, by, bw, bh);
    }
    // ---- 道路變化：隨機拿掉幾段路，形成 T 字路口和轉角 ----
    // 一「段」路＝兩個路口之中的那一截。V(gx,gy)：街區 gx 和 gx+1 中間的直向路；H(gx,gy)：街區 gy 和 gy+1 中間的橫向路
    // 路口 (gx,gy) 在街區 gx 右邊、街區 gy 下面，連著：上 V(gx,gy)、下 V(gx,gy+1)、左 H(gx,gy)、右 H(gx+1,gy)
    const gone = new Set(['V2,1', 'V2,2', 'H2,1', 'H3,1', 'V4,3', ...preGone]);   // 本來就不是路（在公園、超市、倉庫、辦公室裡面）
    const degree = (gx, gy) => ['V' + gx + ',' + gy, 'V' + gx + ',' + (gy + 1), 'H' + gx + ',' + gy, 'H' + (gx + 1) + ',' + gy].filter(k => !gone.has(k)).length;
    const cand = [];
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS - 1; gx++) cand.push(['V', gx, gy]);
    for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS; gx++) cand.push(['H', gx, gy]);
    cand.sort(() => Math.random() - .5);
    let removed = 0; const target = ri(34, 42);              // 約 3 成的路段拿掉（8×9 街區全部約 127 段）→ T 字路口、轉角明顯變多
    for (const [k, gx, gy] of cand) {
      if (removed >= target) break;
      const key = k + gx + ',' + gy; if (gone.has(key) || protectSeg.has(key)) continue;   // 第 176 項：受保護的路段不拿
      // 這段路兩頭的路口（在最外圈的那頭不用檢查）
      const ends = k === 'V' ? [[gx, gy - 1], [gx, gy]].filter(([, y]) => y >= 0 && y < ROWS - 1)
                             : [[gx - 1, gy], [gx, gy]].filter(([x]) => x >= 0 && x < COLS - 1);
      gone.add(key);
      if (ends.some(([x, y]) => degree(x, y) < 2)) { gone.delete(key); continue; }   // 拿掉後路口只剩一條路 → 不拿
      removed++;
      const [sx, sy, sw, sh] = k === 'V' ? [LX(gx) + 12, LY(gy), RW, 10] : [LX(gx), LY(gy) + 10, 12, RW];
      // 拿掉的路變成什麼地面：看兩邊的街區——兩邊都是停車場／水泥地／工地泥土就鋪一樣的，其他鋪草皮
      // 兩邊街區靠這段路的人行道也換成同樣的地面 → 看起來是一整片連起來的空地
      const [ax, ay, bx2, by2] = k === 'V' ? [LX(gx) + 5, LY(gy) + 5, LX(gx + 1) + 5, LY(gy) + 5] : [LX(gx) + 5, LY(gy) + 5, LX(gx) + 5, LY(gy + 1) + 5];
      // 第 115 項：接兩邊街區的地面。兩邊一樣 → 整段鋪那一種；不一樣 → 從中間分開，各接各的（交界由「自然地面」做成不規則過渡）
      // 只有旁邊真的是公園才用公園草地；其他（院子、建築的街區）用院子／空地的地面
      const sideMat = z => (z === 5 || z === 6 || z === 7 || z === 3) ? z : z === 4 ? 3 : 2;
      const za = sideMat(zone[ay * W + ax]), zb = sideMat(zone[by2 * W + bx2]), mat = za === zb ? za : -1;
      for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) {
        const firstHalf = k === 'V' ? x < sx + sw / 2 : y < sy + sh / 2;   // 靠 A 街區（左／上）的那一半
        setZ(x, y, mat >= 0 ? mat : firstHalf ? za : zb);
      }
      const walk = k === 'V' ? [[LX(gx) + 11, LY(gy), 1, 10, za], [LX(gx + 1), LY(gy), 1, 10, zb]] : [[LX(gx), LY(gy) + 9, 12, 1, za], [LX(gx), LY(gy + 1), 12, 1, zb]];
      for (const [wx, wy, ww, wh, wz] of walk) for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) if (zone[y * W + x] === 1 && get(x, y) === T_G) setZ(x, y, wz);
      const parking = mat === 5;                              // 兩邊都是停車場：這段也畫停車格、停幾台車
      if (parking) {                                          // （停車場：保留舊程式，目前不用）
        const slots = [];
        for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x += 2) slots.push([x, y]);
        slots.sort(() => Math.random() - .5);
        let nCars = 0; const maxCars = ri(1, 3);
        for (const [x, y] of slots) {
          if (nCars >= maxCars) break;
          if (get(x, y) !== T_G || get(x + 1, y) !== T_G || get(x, y - 1) === T_CAR || get(x, y + 1) === T_CAR) continue;   // 不要上下疊在一起
          putCar(x, y); nCars++;
        }
      } else {                                                // 草地：偶爾長一棵樹／灌木，偶爾有木箱
        if (mat === 3 || (mat < 0 && (za === 3 || zb === 3))) for (let i = 0; i < ri(0, 1); i++) set(sx + rnd(sw), sy + rnd(sh), T_TREE);   // 只有接公園草地的會長樹
        if (Math.random() < .3) addContainer('crate', sx + rnd(sw), sy + rnd(sh));
      }
    }
    // 第 176 項：死路——路口只剩一條路接進來：盡頭那一邊排一排施工路障（裝飾，走得過去）；一條路都沒有的路口：變回空地
    for (let gy = 0; gy < ROWS - 1; gy++) for (let gx = 0; gx < COLS - 1; gx++) {
      const jx = LX(gx) + 12, jy = LY(gy) + 10;
      if (zone[(jy + 1) * W + jx + 1] !== 0) continue;                       // 這個路口已經不是馬路了（公園、倉庫…）
      const dirs = { N: !gone.has('V' + gx + ',' + gy) && gy >= 0, S: !gone.has('V' + gx + ',' + (gy + 1)), W: !gone.has('H' + gx + ',' + gy), E: !gone.has('H' + (gx + 1) + ',' + gy) };
      const open = Object.keys(dirs).filter(d => dirs[d]);
      if (open.length === 0) { for (let y = jy; y < jy + RW; y++) for (let x = jx; x < jx + RW; x++) if (get(x, y) === T_G) setZ(x, y, 2); continue; }
      if (open.length !== 1) continue;
      const d = open[0];                                                     // 只剩這一條：路障排在對面那一邊
      for (let k = 0; k < RW; k++) {
        const [x, y] = d === 'N' ? [jx + k, jy + 2] : d === 'S' ? [jx + k, jy] : d === 'W' ? [jx + 2, jy + k] : [jx, jy + k];
        if (get(x, y) === T_G && !furn[y * W + x]) furn[y * W + x] = FURN.ROADBLOCK;
      }
    }
    // 鎮暴警察：從超市、辦公室、公園裡隨機挑 2 個地方，各守 1 個軍用物資箱
    riotSpots.sort(() => Math.random() - .5).slice(0, 2).forEach(placeRiot);
    // 路燈：放在人行道的轉角
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++)
      for (const [x, y] of [[LX(gx), LY(gy)], [LX(gx) + 11, LY(gy)], [LX(gx), LY(gy) + 9], [LX(gx) + 11, LY(gy) + 9]])
        if (get(x, y) === T_G && zone[y * W + x] === 1) {
          // 第 176 項：旁邊（2 格內）真的有馬路才放（旁邊的路被拿掉的轉角不放）
          let road = false; for (let dy = -2; dy <= 2 && !road; dy++) for (let dx = -2; dx <= 2 && !road; dx++) if (zone[(y + dy) * W + x + dx] === 0 && get(x + dx, y + dy) !== T_WALL) road = true;
          if (!road) continue;
          // 第 160 項：倉庫、警察局的範圍裡不放路燈（只留外圍四個角）
          if (noLamp.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d && !((x === a || x === c) && (y === b || y === d)))) continue;
          // 第 155 項：晚上一半的路燈不會亮（off）；第 162 項：亮的裡面 10% 會閃爍（flicker）、10% 會噴電光（spark）
          const r = Math.random(), mode = r < .4 ? 'off' : r < .65 ? 'faulty' : 'on';   // 第 192 項
          lamps.push({ x: x * TILE + 8, y: y * TILE + 8, mode, seed: Math.random() * 100 });
        }
    // ---- 第 178 項：地圖最外圍——一段一段（一個街區長）隨機：約一半是馬路、一半是郊外的泥土地或草皮 ----
    //   左邊、上面原本 1 格的細條一律變成草皮；出生點附近另外在選好出生點之後再整理（地下室出口只在土地／草皮上）
    {
      const nat = (x0, y0, x1, y1, z) => { for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) if (zone[y * W + x] === 0 && get(x, y) === T_G) setZ(x, y, z); };
      nat(1, 1, 1, H - 2, 2); nat(1, 1, W - 2, 1, 2);                          // 左邊、上面的細條
      const rx0 = LX(COLS - 1) + 12, by0 = LY(ROWS - 1) + 10;
      for (let gy = 0; gy < ROWS; gy++) if (Math.random() < .5) nat(rx0, gy ? LY(gy) : 1, W - 2, gy === ROWS - 1 ? by0 - 1 : LY(gy) + 12, Math.random() < .5 ? 2 : 7);   // 右邊
      for (let gx = 0; gx < COLS; gx++) if (Math.random() < .5) nat(gx ? LX(gx) : 1, by0, gx === COLS - 1 ? W - 2 : LX(gx) + 14, H - 2, Math.random() < .5 ? 2 : 7);   // 下面（含右下角）
    }
    // 馬路上的廢棄車輛（可以當掩體）
    for (let i = 0; i < 100; i++) {                         // 地圖變寬，路上的車也多一點（+50%）
      const x = ri(2, W - 4), y = ri(2, H - 3);
      if (zone[y * W + x] === 0 && zone[y * W + x + 1] === 0 && areaIs(x - 1, y - 1, 4, 3, T_G)) putCar(x, y);
    }
    // ---- 封鎖線：沿著一條直向的馬路，從地圖上緣一路排到下緣（拒馬＋水泥護欄），只在城鎮中間的 2 個路口留缺口 ----
    // 外圍道路一定會被切斷 → 必須轉進城鎮、從缺口（檢查哨）通過。左右各挑一條路，兩條封鎖線把小鎮分成三區
    // 放一格拒馬／護欄（擋在上面的箱子拿掉，不然封鎖線會有洞）
    // 拒馬、護欄「一段一段」排：拒馬連續 5～9 格、護欄連續 3～5 格，輪流（不會一格一格交錯）
    let runKind = Math.random() < .5 ? FURN.BARRICADE : FURN.JERSEY, runLeft = 0;
    const nextKind = () => {
      if (runLeft <= 0) { runKind = runKind === FURN.BARRICADE ? FURN.JERSEY : FURN.BARRICADE; runLeft = runKind === FURN.BARRICADE ? ri(5, 9) : ri(3, 5); }
      runLeft--; return runKind;
    };
    const barrier = (x, y, force) => {                       // force：指定種類（檢查哨的門柱＝護欄）
      if (get(x, y) !== T_G) return;
      if (noBarrier.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) return;   // 倉庫的貨場裡不放（鐵網本身就是一道牆）
      if (gapCore.has(x + ',' + y)) return;                    // 第 170 項：別條封鎖線的缺口裡不放
      if (furn[y * W + x] === FURN.WORK_LIGHT) return;                      // 第 173 項：檢查哨的照明燈留著
      for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1);
      set(x, y, T_FURN); furn[y * W + x] = force || nextKind();
    };
    const removeCarAt = (x, y) => {                          // 拿掉佔到 (x, y) 的整台車
      const i = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x));
      if (i >= 0) { set(cars[i].x, y, T_G); set(cars[i].x + 1, y, T_G); cars.splice(i, 1); }
    };
    // 在建築的某一面牆上開一個 2 格的門（side：2 左、3 右、0 上、1 下）；門內側擋到的家具拿掉
    const addDoor = (b, side) => {
      const horiz = side < 2, x = side === 2 ? b.x : side === 3 ? b.x + b.w - 1 : b.x + 1 + rnd(b.w - 3), y = side === 0 ? b.y : side === 1 ? b.y + b.h - 1 : b.y + 1 + rnd(b.h - 3);
      for (const k of [0, 1]) {
        const dx = horiz ? x + k : x, dy = horiz ? y : y + k, ix = dx + (side === 2 ? 1 : side === 3 ? -1 : 0), iy = dy + (side === 0 ? 1 : side === 1 ? -1 : 0);
        const ox = dx + (side === 2 ? -1 : side === 3 ? 1 : 0), oy = dy + (side === 0 ? -1 : side === 1 ? 1 : 0);
        set(dx, dy, T_FLOOR); doors.add(dx + ',' + dy);
        if (get(ix, iy) === T_FURN) { set(ix, iy, T_FLOOR); furn[iy * W + ix] = 0; }
        if (solidMove(get(ox, oy)) && get(ox, oy) !== T_WALL) { removeCarAt(ox, oy); if (get(ox, oy) !== T_G) set(ox, oy, T_G); }
      }
    };
    const hasDoor = (b, side) => [...doors].some(s => { const [x, y] = s.split(',').map(Number);
      return side === 2 ? x === b.x && y > b.y && y < b.y + b.h - 1 : side === 3 ? x === b.x + b.w - 1 && y > b.y && y < b.y + b.h - 1
           : side === 0 ? y === b.y && x > b.x && x < b.x + b.w - 1 : y === b.y + b.h - 1 && x > b.x && x < b.x + b.w - 1; });
    // ---- 封鎖線（第 139 項）：方向依照出生點和撤離點決定，所以這裡只先「準備好畫一道線的方法」，等撤離點選好再畫 ----
    // 一道線沿著一條馬路，從地圖一邊排到另一邊，留 2 個出入口（從三種裡隨機挑兩種）：
    //   路口：在路口留 2 格缺口（旁邊停車當檢查哨）
    //   空地：在旁邊是空地／院子的那一段留 2 格缺口
    //   穿過建築：線轉彎接到旁邊一棟建築的牆上 → 要從一個門進、另一個門出
    // 寫法：用「沿著線的座標 a」和「垂直方向的座標 c」來寫，直的線 a＝y、c＝x；橫的線 a＝x、c＝y（同一套程式兩個方向都能用）
    makeLine = (orient, idx, target) => {
      const V = orient === 'v';
      const P = (a, c) => V ? [c, a] : [a, c];                           // (a, c) → (x, y)
      const G = (a, c) => get(...P(a, c));
      const c0 = V ? LX(idx) + 12 : LY(idx) + 10;                         // 這條馬路靠前面的那一行／列
      const N = V ? ROWS : COLS, L0 = V ? LY : LX, LOT = V ? 10 : 12;     // 沿著線方向有幾個街區、街區起點、街區長度
      const amax = V ? H : W;
      const skip = new Set(), gaps = new Set();
      // 第 170 項：缺口（從第 a0 排開始、n 排寬）和前後 2 排、線兩旁各 1 格：拿掉已經停的車，之後放的公車、貨車、貨櫃、家具也不能放這裡；記下來畫輪胎痕
      const keepClear = (a0, n) => {
        for (let aa = a0 - 2; aa < a0 + n + 2; aa++) for (let cc = c0 - 1; cc <= c0 + RW; cc++) {
          const [x, y] = P(aa, cc); noVeh.add(x + ',' + y);
          if (aa >= a0 - 1 && aa <= a0 + n && cc >= c0 && cc < c0 + RW) removeCarAt(x, y);
          if (aa >= a0 && aa < a0 + n && cc >= c0 && cc < c0 + RW) {             // 缺口本身：別條封鎖線的拒馬也不能擋在這裡
            gapCore.add(x + ',' + y);
            if (get(x, y) === T_FURN && (furn[y * W + x] === FURN.BARRICADE || furn[y * W + x] === FURN.JERSEY)) { set(x, y, T_G); furn[y * W + x] = 0; }
          }
        }
        gapTracks.push({ V, c0, a0, n });
        gapCenters.push(a0 + n / 2);
        // 第 173 項：缺口旁邊的檢查哨——一盞工地照明燈（晚上亮著、遠遠就看得到一團光）＋沙包（裝飾，不擋路）
        const spots = [[a0 - 1, c0 - 1], [a0 + n, c0 - 1], [a0 - 1, c0 + RW], [a0 + n, c0 + RW], [a0 - 2, c0 - 1], [a0 + n + 1, c0 + RW]].sort(() => Math.random() - .5);
        let lit = false, bags = 0;
        for (const [aa, cc] of spots) {
          const [x, y] = P(aa, cc); if (get(x, y) !== T_G || furn[y * W + x]) continue;
          if (!lit) { furn[y * W + x] = FURN.WORK_LIGHT; workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); lit = true; }
          else if (bags < 2) { furn[y * W + x] = FURN.SANDBAGS; bags++; }
        }
      };
      const gapCenters = [];                                              // 這道線所有缺口的中心（沿著線的座標 a）
      // 第 173 項：出生點 → 撤離點的直線，在哪裡穿過這道線（沿著線的座標）
      const aStar = (() => {
        const sx = sTile[0], sy = sTile[1], ex = target ? target.tx : sx, ey = target ? target.ty : sy;
        const s0 = V ? sx : sy, s1 = V ? ex : ey, b0 = V ? sy : sx, b1 = V ? ey : ex;
        const tt = s1 === s0 ? .5 : clamp((c0 + 1 - s0) / (s1 - s0), 0, 1);
        return b0 + (b1 - b0) * tt;
      })();
      const junctions = [...Array(N - 1).keys()].sort(() => Math.random() - .5);
      // 在某個路口開一個 3 格的缺口：near＝想要靠近的位置（沒給就隨機）；要是真的路口、而且不能太靠近已經有的缺口／建築通道
      const realJ = gg => [0, 1, 2].every(d => [0, 1, 2].every(r => { const [x, y] = P(gg + d, c0 + r); return zone[y * W + x] === 0 && get(x, y) !== T_WALL; }));
      const junctionGap = near => {
        const cand = junctions.filter(j => { const gg = L0(j) + LOT; return realJ(gg) && ![-3, -2, -1, 0, 1, 2, 3, 4, 5].some(d => skip.has(gg + d)); });
        if (!cand.length) return false;
        const j = near == null ? cand[0] : cand.reduce((a, b) => Math.abs(L0(a) + LOT + 1 - near) <= Math.abs(L0(b) + LOT + 1 - near) ? a : b);
        junctions.splice(junctions.indexOf(j), 1);
        const g = L0(j) + LOT;
        for (let aa = g; aa < g + RW; aa++) { skip.add(aa); gaps.add(aa); }   // 整個路口（3×3）都留空
        keepClear(g, RW);
        const [cx, cy] = V ? [c0 + RW, g - 1] : [g - 3, c0 + RW];        // 檢查哨旁的車
        if (Math.random() < .7 && get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !noVeh.has(cx + ',' + cy) && !noVeh.has((cx + 1) + ',' + cy)) putCar(cx, cy);
        return true;
      };
      const kinds = ['junction', 'lot', 'building'].sort(() => Math.random() - .5).slice(0, ri(2, 3));   // 第 173 項：2～3 種缺口
      for (const kind of kinds) {
        let done = false;
        if (kind === 'building') {
          // 找一棟緊鄰這條路（左右／上下 4 格內）的民房／辦公室，用它的牆當作線的一部分
          const lo = b => V ? b.x : b.y, hi = b => V ? b.x + b.w - 1 : b.y + b.h - 1, a0 = b => V ? b.y : b.x, a1 = b => V ? b.y + b.h - 1 : b.x + b.w - 1;
          const cand = buildings.filter(b => (b.type === 'house' || b.type === 'office') && b.h >= 5 && !b.passage &&
            ((lo(b) > c0 && lo(b) <= c0 + 4) || (hi(b) < c0 && hi(b) >= c0 - 4)) && ![...skip].some(a => a >= a0(b) && a <= a1(b)));
          const b = cand[rnd(cand.length)];
          if (b) {
            const after = lo(b) > c0;                                     // 建築在線的右邊／下面
            const near = V ? (after ? 2 : 3) : (after ? 0 : 1), far = V ? (after ? 3 : 2) : (after ? 1 : 0);
            b.passage = true;                                             // 封鎖線要穿過的建築：不蓋二樓
            for (const aa of [a0(b), a1(b)]) {                            // 建築的兩端：從馬路一路排到建築的牆
              const seg = Math.random() < .5 ? 13 : 12;
              const cs = after ? c0 : hi(b) + 1, ce = after ? lo(b) - 1 : c0 + RW - 1;
              for (let cc = Math.min(cs, ce); cc <= Math.max(cs, ce); cc++) barrier(...P(aa, cc), seg);
            }
            for (let a = a0(b) + 1; a < a1(b); a++) skip.add(a);
            for (const a of [a0(b), a1(b)]) skip.add(-1 - a);
            if (!hasDoor(b, near)) addDoor(b, near);
            if (!hasDoor(b, far) && !hasDoor(b, V ? 0 : 2) && !hasDoor(b, V ? 1 : 3)) addDoor(b, far);
            for (let k = 0; k < 30; k++) { const tx = b.x + 1 + rnd(b.w - 2), ty = b.y + 1 + rnd(b.h - 2); if (get(tx, ty) === T_FLOOR && !doors.has(tx + ',' + ty)) { addContainer(Math.random() < .5 ? 'safe' : 'milcrate', tx, ty); break; } }
            gapCenters.push((a0(b) + a1(b)) / 2);
            done = true;
          }
        }
        if (!done && kind === 'lot') {                                    // 兩側都是空地的一段（不是路口）
          // 第 170 項：缺口改成 3 格寬（原本 2 格）
          const as = [];
          for (let g = 0; g < N; g++) for (let a = L0(g) + 2; a <= L0(g) + LOT - 5; a++)
            if ([0, 1, 2].every(d => G(a + d, c0 - 1) === T_G && G(a + d, c0 + RW) === T_G && !skip.has(a + d))) as.push(a);
          if (as.length) { const a = as[rnd(as.length)]; for (const aa of [a, a + 1, a + 2]) { skip.add(aa); gaps.add(aa); } keepClear(a, 3); done = true; }
        }
        if (!done) junctionGap(null);                                     // 路口（第 170 項：要是真的路口——不在公園、倉庫、警察局這些蓋掉馬路的地方裡面）
      }
      // 第 173 項：缺口的位置不要太隨機
      //   ① 出生點到撤離點的直線穿過這道線的地方，2 個街區內一定有一個缺口（往目標走的時候自然會撞見）
      const BLK = LOT + RW;
      if (!gapCenters.some(a => Math.abs(a - aStar) <= 2 * BLK)) junctionGap(aStar);
      //   ② 缺口和缺口之間、缺口到地圖邊緣，最多隔 3 個街區（不會整條線只有兩端有缺口）；最多 4 個缺口
      for (let guard = 0; guard < 4 && gapCenters.length < 4; guard++) {
        const pts = [0, ...gapCenters.slice().sort((p, q) => p - q), amax];
        let worst = -1, wi = 0; for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > worst) { worst = pts[i] - pts[i - 1]; wi = i; }
        if (worst <= 3 * BLK) break;
        if (!junctionGap((pts[wi] + pts[wi - 1]) / 2)) break;
      }
      // 繞道（第 126 項）：線從馬路轉進旁邊的空地／院子，走一段再轉回來（L 形、ㄈ 字形）；碰到建築、車子、家具、門、出生點、撤離點就不繞
      const nearSpot = (x, y) => [sTile, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= 4 && Math.abs(y - sy) <= 4);
      for (let tries = 0, made = 0, want = ri(1, 2); tries < 12 && made < want; tries++) {
        const g = rnd(N), side = Math.random() < .5 ? 1 : -1;
        const ya = L0(g) + 1 + rnd(2), yb = L0(g) + LOT - 4 + rnd(3), xd = side > 0 ? c0 + (V ? ri(5, 9) : ri(4, 7)) : c0 - (V ? ri(4, 8) : ri(3, 6));
        if (ya < 2 || yb > amax - 3) continue;
        let clash = false;
        for (let a = ya - 2; a <= yb + 2 && !clash; a++) if (skip.has(a) || skip.has(-1 - a)) clash = true;
        const path = [];
        for (let cc = Math.min(c0, xd); cc <= Math.max(c0, xd); cc++) { path.push(P(ya, cc)); path.push(P(yb, cc)); }
        for (let a = ya + 1; a < yb; a++) path.push(P(a, xd));
        for (const [px, py] of path) { const v = get(px, py); if (!(v === T_G || v === T_TREE || v === T_BUSH) || doors.has(px + ',' + py) || nearSpot(px, py)) { clash = true; break; } }
        if (clash) continue;
        const seg = Math.random() < .5 ? 13 : 12;
        for (const [px, py] of path) { if (get(px, py) !== T_G) set(px, py, T_G); barrier(px, py, seg); }
        for (let a = ya + 1; a < yb; a++) skip.add(a);
        made++;
      }
      let arrowCnt = rnd(8);
      for (let a = 1; a < amax - 1; a++) if (!skip.has(a)) {
        const [x, y] = P(a, c0);
        if (nearSpot(x, y)) continue;                                     // 出生點、撤離點旁邊不放（不然會把它們關起來）
        const pillar = [1, 2].some(k => gaps.has(a - k) || gaps.has(a + k));   // 缺口旁邊 2 格：護欄門柱
        barrier(x, y, pillar ? FURN.JERSEY : 0);
        if (get(x, y) !== T_FURN) continue;
        // 第 173 項：線本身會「指路」——紅白警示帶越靠近缺口越密；每隔約 8 格一個噴漆箭頭，指向最近的缺口（約 2 成褪色、被塗掉）
        const near = gapCenters.reduce((m, c) => Math.abs(c - a) < Math.abs(m - a) ? c : m, Infinity), d = Math.abs(near - a);
        tapeLv[y * W + x] = d <= 5 ? 3 : d <= 11 ? 2 : d <= 20 ? 1 : 0;
        if (++arrowCnt >= 8 && d > 3 && isFinite(near)) { arrowCnt = 0; if (Math.random() < .8) arrowDir[y * W + x] = V ? (near < a ? 1 : 2) : (near < a ? 3 : 4); }   // 1 上、2 下、3 左、4 右
      }
    };
    // ---- 車禍現場：幾個路口有 3～5 台車撞在一起（不會完全堵死，可以當掩體） ----
    for (let k = 0; k < 4; k++) {
      const cx = LX(rnd(COLS - 1)) + 12, cy = LY(rnd(ROWS - 1)) + 10;
      for (let n = 0, tries = 0; n < ri(3, 5) && tries < 20; tries++) {
        const x = cx + ri(-3, 2), y = cy + ri(-2, 2);
        if (get(x, y) === T_G && get(x + 1, y) === T_G && zone[y * W + x] === 0) { putCar(x, y); n++; }
      }
    }
  } else if (theme === 'town') {
    // ===== 第 182 項：新的小鎮生成（第一批）——先有主幹道當骨架，再放大型建築，從正門拉支線接上路網，補幾條環，最後放成群的民房 =====
    organicTown();
  } else {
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
  }
  // 民房、小木屋裡放容器（每個有 50% 機率不放，讓物資少一點）
  for (const r of rooms) {
    const n = ri(1, Math.min(3, 1 + Math.floor(r.w * r.h / 12)));
    for (let i = 0; i < n; i++) if (Math.random() > .5) {
      if (Math.random() < .5) { addContainer('crate', r.x + rnd(r.w), r.y + rnd(r.h)); continue; }
      // 櫃子：大部分靠著牆放（房間最外圈的格子）；少數放在中間 → 會畫成倒下來的樣子
      const s = rnd(4), [cx, cy] = Math.random() < .15 ? [r.x + rnd(r.w), r.y + rnd(r.h)]
        : s === 0 ? [r.x + rnd(r.w), r.y] : s === 1 ? [r.x + rnd(r.w), r.y + r.h - 1] : s === 2 ? [r.x, r.y + rnd(r.h)] : [r.x + r.w - 1, r.y + rnd(r.h)];
      addContainer('cabinet', cx, cy);
    }
    if (Math.random() < 0.08) addContainer('safe', r.x + rnd(r.w), r.y + rnd(r.h));
  }
  // 戶外也散落一些木箱
  for (let i = 0; i < 5; i++) { const x = ri(2, W - 3), y = ri(2, H - 3); if (get(x, y) === T_G && zone[y * W + x] !== 3) addContainer('crate', x, y); }

  // 出生點與撤離點：從幾個候選位置挑
  let spots = [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4], [W >> 1, 3], [W >> 1, H - 4]];
  // 出生點／撤離點周圍要清空 5×5（＋地下室出口），不能挖到建築：
  //   壓到超市、辦公室、加油站商店、營地小木屋 → 這個候選位置不用；壓到民房、外圍小木屋 → 整棟拆掉（不留半棟）
  const touches = ([sx, sy], b) => sx + 3 >= b.x && sx - 3 <= b.x + b.w - 1 && sy + 3 >= b.y && sy - 3 <= b.y + b.h - 1;
  const keepB = b => b.type === 'market' || b.type === 'office' || b.type === 'shop' || b.type === 'warehouse' || b.type === 'police' || (camp && touches([W >> 1, H >> 1], b) && Math.abs(b.x - (W >> 1)) < 8);
  const okSpots = spots.filter(s => !buildings.some(b => keepB(b) && touches(s, b)));
  if (okSpots.length >= 2) spots = okSpots;
  for (const s of spots) for (let k = buildings.length - 1; k >= 0; k--) {
    const b = buildings[k];
    if (!touches(s, b) || keepB(b)) continue;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { set(x, y, T_G); fst[y * W + x] = 255; furn[y * W + x] = 0; doors.delete(x + ',' + y); }
    for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx >= b.x && containers[i].tx < b.x + b.w && containers[i].ty >= b.y && containers[i].ty < b.y + b.h) containers.splice(i, 1);
    for (let i = guards.length - 1; i >= 0; i--) if (inFootprint(b, guards[i].x, guards[i].y)) guards.splice(i, 1);
    buildings.splice(k, 1);
  }
  for (const [x, y] of spots) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, T_G);
  for (let i = containers.length - 1; i >= 0; i--) if (solidMove(get(containers[i].tx, containers[i].ty))) containers.splice(i, 1);
  for (let i = guards.length - 1; i >= 0; i--) if (solidMove(get(Math.floor(guards[i].x / TILE), Math.floor(guards[i].y / TILE)))) guards.splice(i, 1);
  // 櫃子類（櫃子、檔案櫃、冰箱）：旁邊有牆就靠著那面牆站好；旁邊沒牆 → 倒在地上（被翻倒的樣子）
  for (const c of containers) if (c.kind === 'cabinet' || c.kind === 'filing' || c.kind === 'fridge') {
    const w = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([dx, dy]) => get(c.tx + dx, c.ty + dy) === T_WALL);
    if (w) c.wall = w; else { c.fallen = true; c.fallDir = Math.random() < .5 ? -1 : 1; }
  }
  const si = rnd(spots.length);
  const spawn = { x: spots[si][0] * TILE + 8, y: spots[si][1] * TILE + 8 };
  const sTile = spots[si];
  // ---- 第 184 項：馬路碰到地圖邊界的地方＝封鎖小鎮的檢查站（只有新的小鎮）----
  //   最外面 2 格：橫躺的貨櫃把整條路（含人行道）擋住，兩旁再接幾個水泥護欄
  //   往裡面 3～5 格：沙包牆（一字形或 ㄇ 字形，只擋路中間，人行道留著可以繞到後面）、約 3 成在後面放軍用物資箱
  //   附近的裝飾（走得過去）：沙包、警告牌、倒下的交通錐、彈殼；一盞照明燈；地上有迴轉的輪胎痕
  if (theme === 'town' && ORGANIC) {
    const ok = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
    const freeT = (x, y) => ok(x, y) && (get(x, y) === T_G || get(x, y) === T_BUSH) && !doors.has(x + ',' + y);
    const clearC = (x, y) => { for (let i = containers.length - 1; i >= 0; i--) if (containers[i].tx === x && containers[i].ty === y) containers.splice(i, 1); };
    const solidAt = (x, y, k) => { if (!freeT(x, y)) return false; clearC(x, y); set(x, y, T_FURN); furn[y * W + x] = k; return true; };
    const decoAt = (x, y, k) => { if (!ok(x, y) || get(x, y) !== T_G || furn[y * W + x]) return false; furn[y * W + x] = k; return true; };
    for (const side of ['n', 's', 'w', 'e']) {
      const L = side === 'n' || side === 's' ? W : H, hz = side === 'n' || side === 's';
      const P = (a, d) => side === 'n' ? [a, 1 + d] : side === 's' ? [a, H - 2 - d] : side === 'w' ? [1 + d, a] : [W - 2 - d, a];
      const Z = (a, d) => { const [x, y] = P(a, d); return ok(x, y) ? zone[y * W + x] : -1; };
      for (let a = 2; a < L - 2; a++) {
        if (Z(a, 0) !== 0 || Z(a - 1, 0) === 0) continue;                 // 一段馬路的開頭
        let a1 = a; while (a1 + 1 < L - 2 && Z(a1 + 1, 0) === 0) a1++;
        const ac = (a + a1) >> 1, [cx0, cy0] = P(ac, 0);
        if (a1 - a > 6 || spots.some(([sx, sy]) => Math.abs(sx - cx0) + Math.abs(sy - cy0) <= 10)) { a = a1; continue; }   // 出生點候選位置旁邊不蓋
        let s0 = a, s1 = a1;                                                // 往兩邊包含人行道，再多 1 格
        while (s0 - 1 > 1 && Z(s0 - 1, 0) === 1) s0--; while (s1 + 1 < L - 2 && Z(s1 + 1, 0) === 1) s1++;
        s0 = Math.max(2, s0 - 1); s1 = Math.min(L - 3, s1 + 1);
        // 路燈、車子：這一區不要
        for (let i = lamps.length - 1; i >= 0; i--) { const lx = Math.floor(lamps[i].x / TILE), ly = Math.floor(lamps[i].y / TILE); for (let d = 0; d <= 8; d++) for (let b = s0; b <= s1; b++) { const [x, y] = P(b, d); if (x === lx && y === ly) { lamps.splice(i, 1); d = 99; break; } } }
        for (let d = 0; d <= 6; d++) for (let b = s0; b <= s1; b++) { const [x, y] = P(b, d); if (get(x, y) === T_CAR) { const ci = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x)); if (ci >= 0) { set(cars[ci].x, y, T_G); set(cars[ci].x + 1, y, T_G); cars.splice(ci, 1); } } }
        // ① 貨櫃：一個長 5～6 格、深 2 格；相鄰的兩個用不同的編號（畫的時候分得開）
        let id = 0;
        for (let b = s0; b <= s1;) {
          let len = Math.min(s1 - b + 1, ri(5, 6)); if (s1 - b + 1 - len < 3) len = s1 - b + 1;   // 剩下不到 3 格就併進這一個（不會出現 1 格的小貨櫃）
          const k = (hz ? FURN.CONTAINER_H : FURN.CONTAINER_V) + (id++ % 2);   // +0 或 +1：同方向的兩種貨櫃（CONTAINER_H2、CONTAINER_V2）輪流
          for (let j = b; j < b + len; j++) for (const d of [0, 1]) solidAt(...P(j, d), k);
          b += len;
        }
        for (const [b0, dir] of [[s0 - 1, -1], [s1 + 1, 1]]) for (let j = 0, n = ri(1, 3); j < n; j++) solidAt(...P(b0 + dir * j, 0), FURN.JERSEY);   // 兩旁的水泥護欄
        // ② 沙包牆：路中間那幾格；一半是 ㄇ 字形（兩端往貨櫃那邊折一格）
        const wd = ri(4, 5);
        for (let b = a; b <= a1; b++) solidAt(...P(b, wd), FURN.SANDBAG_WALL);
        if (Math.random() < .5) { solidAt(...P(a, wd - 1), FURN.SANDBAG_WALL); solidAt(...P(a1, wd - 1), FURN.SANDBAG_WALL); }
        if (Math.random() < .3) { const [mx, my] = P(ac, wd - 2); if (freeT(mx, my)) addContainer('milcrate', mx, my); }
        // ③ 照明燈、裝飾
        for (const b of [s0 + 1, s1 - 1, a - 1, a1 + 1].sort(() => Math.random() - .5)) { const [x, y] = P(b, wd + 1); if (decoAt(x, y, FURN.WORK_LIGHT)) { workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); break; } }
        const rndSpot = (d0, d1) => P(ri(s0, s1), ri(d0, d1));
        for (let n = ri(2, 3), t = 0; n > 0 && t < 20; t++) if (decoAt(...rndSpot(wd + 1, wd + 4), FURN.SANDBAGS)) n--;   // 沙包
        for (let t = 0; t < 20; t++) if (decoAt(...P(Math.random() < .5 ? s0 : s1, ri(wd, wd + 3)), FURN.WARNING_SIGN)) break;   // 警告牌（路邊）
        for (let n = ri(1, 2), t = 0; n > 0 && t < 20; t++) if (decoAt(...P(ri(a, a1), ri(wd + 2, wd + 6)), FURN.FALLEN_CONE)) n--;   // 倒下的交通錐
        for (let n = ri(2, 3), t = 0; n > 0 && t < 20; t++) if (decoAt(...P(ri(a - 1, a1 + 1), wd + 1), FURN.SHELL_CASINGS)) n--;   // 彈殼
        // ④ 迴轉的輪胎痕：記下路中間、檢查站前面的位置
        const [ux, uy] = P(ac, wd + 4), [ix, iy] = side === 'n' ? [0, 1] : side === 's' ? [0, -1] : side === 'w' ? [1, 0] : [-1, 0];
        uturns.push({ x: ux * TILE + 8, y: uy * TILE + 8, ix, iy, r: (a1 - a + 1) * TILE / 2 - 4 });
        a = a1;
      }
    }
  }
  // ---- 撤離點：2 個，隨機出現在空地上（空地、草地、停車場、院子；不在建築旁、不在路中間）----
  //   離出生點至少是地圖對角線的 45%，兩個撤離點彼此至少 30%；一開始就標在地圖上（found = true）
  const diag = Math.hypot(W, H);
  const inCamp = (x, y) => camp && x * TILE > camp.x - 48 && x * TILE < camp.x + camp.w + 48 && y * TILE > camp.y - 48 && y * TILE < camp.y + camp.h + 48;
  const openOK = (x, y) => {
    if (theme === 'town' && ![2, 3, 5, 6, 7].includes(zone[y * W + x])) return false;
    if (inCamp(x, y) || buildings.some(b => x >= b.x - 2 && x <= b.x + b.w + 1 && y >= b.y - 2 && y <= b.y + b.h + 1)) return false;
    // 第 176 項：不放在警察局停車場、倉庫貨場這種圍起來的地方
    if ([...noBarrier, ...policeArea].some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) return false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const v = get(x + dx, y + dy);
      if (!(v === T_G || (theme !== 'town' && v === T_TREE))) return false;   // 林場：周圍的樹等一下會砍掉
    }
    return true;
  };
  const extracts = [];
  for (let pass = 0; pass < 2 && extracts.length < 2; pass++) for (let k = 0; k < 6000 && extracts.length < 2; k++) {
    const x = ri(4, W - 5), y = ri(4, H - 5);
    if (Math.hypot(x - sTile[0], y - sTile[1]) < diag * (pass ? .3 : .45)) continue;   // 第二輪放寬一點
    if (extracts.some(e => Math.hypot(x - e.tx, y - e.ty) < diag * (pass ? .2 : .3))) continue;
    if (!openOK(x, y)) continue;
    extracts.push({ x: x * TILE + 8, y: y * TILE + 8, tx: x, ty: y, name: '撤離點', found: true });
  }
  if (!extracts.length) { const s = spots.filter((_, i) => i !== si).sort((a, b) => Math.hypot(b[0] - sTile[0], b[1] - sTile[1]) - Math.hypot(a[0] - sTile[0], a[1] - sTile[1]))[0]; extracts.push({ x: s[0] * TILE + 8, y: s[1] * TILE + 8, tx: s[0], ty: s[1], name: '撤離點', found: true }); }
  // ---- 封鎖線（第 139 項）：每個撤離點配一道，擋在出生點和它中間 ----
  //   撤離點主要在出生點的上下方 → 橫的線（沿橫向馬路）；主要在左右方 → 直的線（沿直向馬路）
  //   位置：出生點到撤離點 40%～60% 的地方，挑最近的那條馬路（兩道同方向時不會用同一條路）
  if (makeLine) {
    const used = { v: new Set(), h: new Set() };
    for (const e of extracts) {
      const dx = e.tx - sTile[0], dy = e.ty - sTile[1], orient = Math.abs(dy) >= Math.abs(dx) ? 'h' : 'v';
      const target = orient === 'h' ? sTile[1] + dy * rr(.4, .6) : sTile[0] + dx * rr(.4, .6);
      const n = orient === 'h' ? ROWS - 1 : COLS - 1, pos = k => orient === 'h' ? 2 + k * ROAD_PY + 10 : 2 + k * ROAD_PX + 12;
      const order = [...Array(n).keys()].filter(k => !used[orient].has(k) && !used[orient].has(k - 1) && !used[orient].has(k + 1)).sort((a, b) => Math.abs(pos(a) - target) - Math.abs(pos(b) - target));
      if (!order.length) continue;
      used[orient].add(order[0]); makeLine(orient, order[0], e);
    }
  }
  // ---- 第 182 項第三批：新路網的封鎖線 ----
  // 每個撤離點配一道，擋在出生點和它中間（40%～60% 的地方）。線不再沿著一條直的馬路，而是用「找路」的方式，
  // 從地圖的一邊找一條「最便宜」的線拉到另一邊：
  //   盡量待在目標的那一行／列附近、少轉彎；穿過馬路比較貴（所以會「橫切」馬路，不會沿著馬路走）
  //   不能穿過建築、門口旁邊、出生點／撤離點旁邊、倉庫貨場、警察局、菜園
  //   車子本來就擋路 → 可以直接當作線的一部分（不用換成拒馬）；樹不行（會被砍掉）
  // 缺口開在「有路跨過它」的地方（線橫切馬路的那 3 格），偶爾在空地上也開一個；其他規則（照明燈、沙包、門柱、警示帶、噴漆箭頭）和舊的一樣
  if (theme === 'town' && ORGANIC) {
    let runKind = Math.random() < .5 ? FURN.BARRICADE : FURN.JERSEY, runLeft = 0;
    const nextKind = () => { if (runLeft <= 0) { runKind = runKind === FURN.BARRICADE ? FURN.JERSEY : FURN.BARRICADE; runLeft = runKind === FURN.BARRICADE ? ri(5, 9) : ri(3, 5); } runLeft--; return runKind; };
    const removeCarAt = (x, y) => { const i = cars.findIndex(c => c.y === y && (c.x === x || c.x + 1 === x)); if (i >= 0) { set(cars[i].x, y, T_G); set(cars[i].x + 1, y, T_G); cars.splice(i, 1); } };
    const lampAt = new Set(lamps.map(l => Math.floor(l.x / TILE) + ',' + Math.floor(l.y / TILE)));
    const inBox = (x, y, list) => list.some(([a, b, c, d]) => x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= d + 1);
    const nearSpot = (x, y, r) => [...spots, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= r && Math.abs(y - sy) <= r);
    const nearDoorT = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (doors.has((x + dx) + ',' + (y + dy))) return true; return false; };
    const lineTiles = new Set();                                   // 已經畫好的封鎖線（第二道線不能穿過它，只能接到它上面）
    // 出生點這一側：從出生點走得到的範圍（已經畫好的封鎖線連缺口都當作牆）→ 第二道線一定畫在出生點這一側
    let side = null;
    const calcSide = () => {
      side = new Uint8Array(W * H); const q = [sTile]; side[sTile[1] * W + sTile[0]] = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || side[i] || lineTiles.has(i) || solidMove(t[i])) continue; side[i] = 1; q.push([nx, ny]); } }
    };
    const onSide = (x, y) => side[y * W + x] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => side[(y + b) * W + x + a]);
    // 這一格能不能當作線的一部分；回傳「代價」（Infinity＝不行）
    const cellCost = (x, y) => {
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return Infinity;
      const i = y * W + x, v = t[i], z = zone[i];
      if (lineTiles.has(i) || !onSide(x, y)) return Infinity;
      if (!(v === T_G || v === T_CAR || v === T_BUSH)) return Infinity;   // 樹不行：之後「保證走得到」的檢查可能會砍樹，線就會破洞
      if (z === 9 || lampAt.has(x + ',' + y) || nearDoorT(x, y) || nearSpot(x, y, 5) || inBox(x, y, noBarrier) || inBox(x, y, policeArea)) return Infinity;
      return z === 0 ? 4 : z === 1 ? 1.5 : 1;
    };
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // 找一道線：V＝直的線（從上拉到下），target＝想待的那一列／行
    const findLine = (V, target, avoid, far) => {                 // far：從另一邊開始拉（出生點那一側碰不到這一邊時）
      const s0 = far ? (V ? H - 2 : W - 2) : 1, g0 = far ? 1 : (V ? H - 2 : W - 2);
      const N = W * H * 4, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
      const heap = [];                                             // 簡單的二元堆積（每次拿出最便宜的）
      const push = (d, s) => { heap.push([d, s]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const dev = (x, y) => Math.abs((V ? x : y) - target) * .35 + (avoid ? avoid(x, y) : 0);
      for (let c = 1; c < (V ? W : H) - 1; c++) {                  // 起點：地圖的一邊（直的線＝上緣第 1 列）
        const x = V ? c : s0, y = V ? s0 : c, cc = cellCost(x, y); if (!isFinite(cc)) continue;
        const s = ((y * W + x) << 2) | (V ? 2 : 0); dist[s] = cc + dev(x, y); push(dist[s], s);
      }
      let goal = -1;
      while (heap.length) {
        const [d, s] = pop(); if (d > dist[s]) continue;
        const i = s >> 2, dir = s & 3, x = i % W, y = (i / W) | 0;
        if ((V ? y : x) === g0) { goal = s; break; }               // 到了另一邊
        // 第二道線：碰到第一道線也算到了（變成 T 字形，不會交叉成十字）
        if (DIRS.some(([dx, dy]) => lineTiles.has((y + dy) * W + x + dx)) && Math.abs((V ? y : x) - s0) > 3) { goal = s; break; }
        for (let k = 0; k < 4; k++) {
          const nx = x + DIRS[k][0], ny = y + DIRS[k][1], cc = cellCost(nx, ny); if (!isFinite(cc)) continue;
          const nd = d + cc + dev(nx, ny) + (k !== dir ? 2.5 : 0), ns = ((ny * W + nx) << 2) | k;
          if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = s; push(nd, ns); }
        }
      }
      if (goal < 0) return null;
      const path = []; for (let s = goal; s >= 0; s = prev[s]) path.push([(s >> 2) % W, ((s >> 2) / W) | 0]);
      return path.reverse();
    };
    const lines = [];
    for (const e of [...extracts, ...extracts, ...extracts]) {    // 每個撤離點最多試 3 次（已經被隔開的會直接跳過）
      if (e.hatch) continue;                                       // 地下室出口（就在出生點）不用配封鎖線
      calcSide();
      if (!side[e.ty * W + e.tx]) continue;                        // 已經被前一道線隔開了，不用再一道
      const dx = e.tx - sTile[0], dy = e.ty - sTile[1], V = Math.abs(dx) > Math.abs(dy);   // 撤離點在左右 → 直的線
      const target = V ? sTile[0] + dx * rr(.4, .6) : sTile[1] + dy * rr(.4, .6);
      const prevSame = lines.filter(l => l.V === V);
      const avoid = prevSame.length ? (x, y) => prevSame.some(l => Math.abs((V ? x : y) - l.target) < 16) ? 6 : 0 : null;   // 同方向的兩道線至少隔約 16 格
      const path = findLine(V, target, avoid, false) || findLine(V, target, avoid, true);
      if (!path || path.length < 10) continue;
      lines.push({ V, target }); barLines.push({ V, path, ex: [e.tx, e.ty] });
      // 出生點 → 撤離點的直線在哪裡穿過這道線（沿著線的座標）
      const tt = (V ? dx : dy) === 0 ? .5 : clamp((target - (V ? sTile[0] : sTile[1])) / (V ? dx : dy), 0, 1);
      const aStar = V ? sTile[1] + dy * tt : sTile[0] + dx * tt;
      const along = ([x, y]) => V ? y : x;
      // 可以開缺口的地方：連續 3 格是直的（沿著線的方向）、沒有樹和車擋著
      // 缺口兩旁（橫越線的方向，前後 2 格）也要走得過去（車子會被移走），不然缺口通到死角
      const perp = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
      const passOK = (x, y) => { const v = get(x, y); return (v === T_G || v === T_BUSH || v === T_CAR) && !lineTiles.has(y * W + x); };
      const straight = i => i > 2 && i < path.length - 3 && [-1, 0, 1].every(k => {
        const [x, y] = path[i + k];
        return (V ? x === path[i][0] : y === path[i][1]) && [T_G, T_CAR].includes(get(x, y)) && perp.every(([ox, oy]) => passOK(x + ox, y + oy) && passOK(x + 2 * ox, y + 2 * oy));
      });
      const roadC = [], lotC = [];
      path.forEach((p, i) => {
        if (!straight(i)) return;
        const zs = [-1, 0, 1].map(k => zone[path[i + k][1] * W + path[i + k][0]]);
        // 馬路缺口：要真的是「有路跨過線」——缺口前後（橫越線的方向）也是馬路，不是沿著馬路走的那一段
        const [px, py] = p, crossRoad = perp.every(([ox, oy]) => [1, 2].every(m => zone[(py + oy * m) * W + px + ox * m] === 0));
        if (zs.every(z => z === 0) && crossRoad) roadC.push(i);
        else if (zs.every(z => [2, 3, 5, 6, 7].includes(z))) {
          const [x, y] = p, o = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];   // 兩旁也要走得過去
          if (o.every(([ox, oy]) => get(x + ox, y + oy) === T_G && get(x + 2 * ox, y + 2 * oy) === T_G)) lotC.push(i);
        }
      });
      const gaps = [];                                             // 缺口中心（路徑上的第幾格）
      const farFromGaps = i => gaps.every(g => Math.abs(g - i) >= 10);
      const pick = (want, list) => { const c = list.filter(farFromGaps); if (!c.length) return false; gaps.push(c.reduce((a, b) => Math.abs(want(a)) <= Math.abs(want(b)) ? a : b)); return true; };
      // ① 出生點到撤離點的直線穿過的地方，附近一定有一個缺口（優先開在馬路上）
      const toStar = i => along(path[i]) - aStar;
      if (!pick(i => Math.abs(toStar(i)) <= 22 ? toStar(i) : 999 + Math.abs(toStar(i)), roadC)) pick(toStar, lotC);
      // ② 缺口之間、缺口到線的兩端最多隔約 45 格；最多 4 個
      for (let guard = 0; guard < 4 && gaps.length < 4; guard++) {
        const pts = [0, ...gaps.slice().sort((a, b) => a - b), path.length - 1];
        let worst = -1, wi = 1; for (let k = 1; k < pts.length; k++) if (pts[k] - pts[k - 1] > worst) { worst = pts[k] - pts[k - 1]; wi = k; }
        if (worst <= 45) break;
        const mid = (pts[wi] + pts[wi - 1]) / 2;
        if (!pick(i => i - mid, roadC.filter(i => i > pts[wi - 1] && i < pts[wi])) && !pick(i => i - mid, lotC.filter(i => i > pts[wi - 1] && i < pts[wi]))) break;
      }
      if (gaps.length < 2) pick(() => Math.random(), roadC.length ? roadC : lotC);
      if (gaps.length < 4 && Math.random() < .35) pick(() => Math.random(), lotC);   // 偶爾在空地上也開一個
      if (!gaps.length) continue;
      const gapIdx = new Set();
      for (const g of gaps) for (let k = -1; k <= 1; k++) gapIdx.add(g + k);
      // 先模擬一次：排上這道線之後，撤離點還走得到、而且不會關出一塊走不進去的死角（不然之後「保證走得到」會把線拆出洞）
      const reachN = blocked => {
        const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1; let n = 1;
        while (q.length) { const [x, y] = q.pop(); for (const [a, b] of DIRS) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || blocked.has(i)) continue;
          if (solidMove(t[i]) && !(t[i] === T_CAR && blocked.free.has(i))) continue; seen[i] = 1; n++; q.push([nx, ny]); } }
        return { n, seen };
      };
      const none = new Set(); none.free = new Set();
      const blocked = new Set(); blocked.free = new Set();
      path.forEach(([x, y], i) => { if (!gapIdx.has(i)) blocked.add(y * W + x); });
      for (const g of gaps) for (let k = -1; k <= 1; k++) { const [x, y] = path[g + k]; blocked.free.add(y * W + x); for (const [ox, oy] of perp) for (const m of [1, 2]) blocked.free.add((y + oy * m) * W + x + ox * m); }
      const before = reachN(none), after = reachN(blocked);
      if (!after.seen[e.ty * W + e.tx] || after.n < before.n - path.length - 5) { barLines.pop(); lines.pop(); continue; }
      // 缺口：3 格留空、附近不停車；記下來畫輪胎痕、地圖上的綠點；旁邊放照明燈＋沙包
      for (const g of gaps) {
        const [gx, gy] = path[g];
        for (let yy = gy - 3; yy <= gy + 3; yy++) for (let xx = gx - 3; xx <= gx + 3; xx++) {
          noVeh.add(xx + ',' + yy);
          if (Math.abs(xx - gx) <= 1 && Math.abs(yy - gy) <= 1 && get(xx, yy) === T_CAR) removeCarAt(xx, yy);
        }
        for (let k = -1; k <= 1; k++) {
          const [x, y] = path[g + k]; gapCore.add(x + ',' + y); if (get(x, y) === T_CAR) removeCarAt(x, y);
          for (const [ox, oy] of perp) for (const m of [1, 2]) if (get(x + ox * m, y + oy * m) === T_CAR) removeCarAt(x + ox * m, y + oy * m);
        }
        gapTracks.push({ V, c0: (V ? gx : gy) - 1, a0: (V ? gy : gx) - 1, n: 3 });   // 和舊的格式一樣：a＝沿著線、c＝橫越線（車子橫越線開過缺口）
        const side = V ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
        const spots = [];
        for (const k of [-2, 2, -3, 3]) if (path[g + k]) for (const [ox, oy] of side) spots.push([path[g + k][0] + ox, path[g + k][1] + oy]);
        spots.sort(() => Math.random() - .5);
        let lit = false, bags = 0;
        for (const [x, y] of spots) {
          if (get(x, y) !== T_G || furn[y * W + x] || lampAt.has(x + ',' + y)) continue;
          if (!lit) { furn[y * W + x] = FURN.WORK_LIGHT; workLights.push({ x: x * TILE + 8, y: y * TILE + 8 }); lit = true; }
          else if (bags < 2) { furn[y * W + x] = FURN.SANDBAGS; bags++; }
        }
        if (Math.random() < .6) {                                  // 檢查哨旁的車（停在線的一側、不擋缺口）
          const [ox, oy] = side[rnd(2)], [px, py] = path[Math.min(path.length - 1, g + 3)], cx = px + ox * 2, cy = py + oy * 2;
          if (get(cx, cy) === T_G && get(cx + 1, cy) === T_G && !noVeh.has(cx + ',' + cy) && !noVeh.has((cx + 1) + ',' + cy)) putCar(cx, cy);
        }
      }
      // 排拒馬／護欄；樹、車子留著當線的一部分
      let arrowCnt = rnd(8);
      path.forEach(([x, y], i) => {
        lineTiles.add(y * W + x);
        if (gapIdx.has(i)) return;
        const v = get(x, y);
        if (v === T_TREE || v === T_CAR) return;
        if (v === T_BUSH) set(x, y, T_G);
        for (let k = containers.length - 1; k >= 0; k--) if (containers[k].tx === x && containers[k].ty === y) containers.splice(k, 1);
        const pillar = [1, 2].some(k => gapIdx.has(i - k) || gapIdx.has(i + k));   // 缺口旁邊 2 格：護欄門柱
        set(x, y, T_FURN); furn[y * W + x] = pillar ? FURN.JERSEY : nextKind();
        // 警示帶越靠近缺口越密；每隔約 8 格一個噴漆箭頭，指向最近的缺口
        const ng = gaps.reduce((m, g) => Math.abs(g - i) < Math.abs(m - i) ? g : m, Infinity), d = Math.abs(ng - i);
        tapeLv[y * W + x] = d <= 5 ? 3 : d <= 11 ? 2 : d <= 20 ? 1 : 0;
        if (++arrowCnt >= 8 && d > 3 && isFinite(ng)) {
          arrowCnt = 0;
          if (Math.random() < .8) { const [nx, ny] = path[ng]; arrowDir[y * W + x] = V ? (ny < y ? 1 : 2) : (nx < x ? 3 : 4); }   // 1 上、2 下、3 左、4 右
        }
      });
    }
  }
  // ---- 公車、貨車（第 141 項）、停在路以外的車（第 142 項）：小鎮 ----
  // 每放一台就檢查：出生點走得到的範圍不能突然變小（不能把一塊地方關起來），撤離點也要走得到；不行就拿掉
  if (theme === 'town') {
    const reach = () => {                                    // 從出生點走得到幾格；撤離點都走得到嗎
      const seen = new Uint8Array(W * H), q = [sTile]; seen[sTile[1] * W + sTile[0]] = 1; let n = 1;
      while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, i = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[i] || solidMove(t[i])) continue; seen[i] = 1; n++; q.push([nx, ny]); } }
      return { n, ok: extracts.every(e => seen[e.ty * W + e.tx]) };
    };
    let base = reach().n;
    const near = (x, y) => [sTile, ...extracts.map(e => [e.tx, e.ty])].some(([sx, sy]) => Math.abs(x - sx) <= 4 && Math.abs(y - sy) <= 4);
    const tryPlace = (tiles, v, onPlace) => {                 // 放一台（tiles：佔的格子），不行就復原
      if (tiles.some(([x, y]) => get(x, y) !== T_G || nearDoor(x, y) || near(x, y) || noVeh.has(x + ',' + y))) return false;   // 第 170 項：不停在封鎖線缺口附近
      const tv = v.kind ? T_BIG : T_CAR;
      for (const [x, y] of tiles) set(x, y, tv);
      const r = reach();
      if (!r.ok || r.n < base - tiles.length - 2) { for (const [x, y] of tiles) set(x, y, T_G); return false; }
      base = r.n; onPlace(); return true;
    };
    const roadH = isRoadRow, roadV = isRoadCol;
    const addBig = (kind, len, onRoad, zones) => {
      for (let k = 0; k < 200; k++) {
        const vert = Math.random() < .5, x = ri(2, W - 3 - (vert ? 0 : len)), y = ri(2, H - 3 - (vert ? len : 0));
        const tiles = []; for (let i = 0; i < len; i++) tiles.push(vert ? [x, y + i] : [x + i, y]);
        // 第 182 項：新的路網沒有方格 → 改成看「這幾格兩旁也是路」（停在 3 格寬的路中間、順著路的方向）
        const z0 = (tx, ty) => zone[ty * W + tx] === 0;
        const onRoadOK = ORGANIC ? tiles.every(([tx, ty]) => z0(tx, ty) && (vert ? z0(tx - 1, ty) && z0(tx + 1, ty) : z0(tx, ty - 1) && z0(tx, ty + 1)))
                                 : tiles.every(([tx, ty]) => z0(tx, ty) && (vert ? roadV(tx) : roadH(ty)));
        if (onRoad ? !onRoadOK : !tiles.every(([tx, ty]) => zones.includes(zone[ty * W + tx]))) continue;
        const v = { kind, x, y, len, vert, dir: Math.random() < .5 ? 1 : -1, col: rnd(4), burnt: Math.random() < .25, open: kind === 'truck' && Math.random() < .3 };
        if (!tryPlace(tiles, v, () => bigCars.push(v))) continue;
        if (v.open) {                                        // 後門開著的貨車：貨櫃後面放一個可以搜的「貨櫃」
          const bx = vert ? x : (v.dir > 0 ? x - 1 : x + len), by = vert ? (v.dir > 0 ? y - 1 : y + len) : y;
          if (get(bx, by) === T_G) containers.push({ kind: 'cargo', name: CONTAINER_NAME.cargo, tx: bx, ty: by, x: bx * TILE + 8, y: by * TILE + 9, items: rollLoot('cargo'), found: 0, revealT: 0, opened: false });
          else v.open = false;
        }
        return;
      }
    };
    for (let k = ri(3, 5); k > 0; k--) addBig('bus', 4, true);
    for (let k = ri(5, 8); k > 0; k--) addBig('truck', 3, Math.random() < .5, [5, 6, 7]);
    // 停在路以外的汽車：院子、空地、工地、公園邊緣；草地上留一點車痕
    for (let k = 0, made = 0, want = ri(10, 15); k < 400 && made < want; k++) {
      const x = ri(2, W - 4), y = ri(2, H - 3), z = zone[y * W + x];
      if (![2, 3, 7].includes(z) || zone[y * W + x + 1] !== z) continue;
      const dir = Math.random() < .5 ? 1 : -1;
      if (tryPlace([[x, y], [x + 1, y]], {}, () => { cars.push({ x, y, dir, col: rnd(5), smoke: Math.random() < .1 }); if (z !== 7) tracks.push({ x, y, dir }); })) made++;
    }
  }
  // 撤離點周圍：小鎮清掉車子以外的雜物；林場清出圓形的林間空地（只砍樹，不動牆）
  for (const e of [{ tx: sTile[0], ty: sTile[1] }, ...extracts]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++)
    if (Math.hypot(dx, dy) <= 3.6 && get(e.tx + dx, e.ty + dy) === T_TREE) set(e.tx + dx, e.ty + dy, T_G);
  // 第 121 項：一叢一叢的樹 → 只留一部分變成「大樹」（樹幹 1 格＋上面 3×2 的樹冠），其他變成灌木叢（擋視線、不擋子彈、可以穿過去但比較慢）
  // 單獨一棵的樹照樣是大樹
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (get(x, y) === T_TREE) {
    let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && get(x + a, y + b) === T_TREE) n++;
    if (n >= 2 && Math.random() < .65) set(x, y, T_BUSH);
  }
  // 保證走得到：從出生點走不到撤離點（或林場營地）的話，沿著最短的路把擋路的樹（或拒馬）拆出一條通道
  const targets = extracts.map(e => [e.tx, e.ty]);
  if (camp) targets.push([W >> 1, (H >> 1) - 5]);                   // 營地裡面（從北邊的入口進去）
  for (const tg of targets) carvePath(t, W, H, sTile, tg, furn);
  // 地下室出口：出生點旁邊一個 3×2 格的水泥樓梯口（角色從這裡走出來，不會像突然空降）
  // 出生點在地圖上緣 → 出口蓋在出生點上面、開口朝下；在下緣 → 蓋在下面、開口朝上
  // 第 178 項：地下室出口只在土地／草皮上——出生點附近（6 格內）的馬路、人行道改成泥土地；出生點所在的那一段外圍整段都是郊外的地；上面停的車移走
  if (theme === 'town') {
    const [sx0, sy0] = spots[si], conv = new Set(), dz = Math.random() < .5 ? 7 : 2;
    // 第 182 項：新的小鎮生成只把人行道改成泥土，不動馬路（不然會把路切斷）
    const toDirt = (x, y, z) => { if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return; const i = y * W + x; if ((zone[i] === 1 || (zone[i] === 0 && !ORGANIC)) && (get(x, y) === T_G || get(x, y) === T_CAR)) { zone[i] = z; conv.add(i); } };
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) toDirt(sx0 + dx, sy0 + dy, 7);
    const rx0 = 2 + (COLS - 1) * ROAD_PX + 12, by0 = 2 + (ROWS - 1) * ROAD_PY + 10;
    if (sx0 >= rx0) { const gy = Math.max(0, Math.min(ROWS - 1, Math.floor((sy0 - 2) / ROAD_PY))); for (let y = 2 + gy * ROAD_PY; y <= 2 + gy * ROAD_PY + 12; y++) for (let x = rx0; x <= W - 2; x++) toDirt(x, y, dz); }
    if (sy0 >= by0) { const gx = Math.max(0, Math.min(COLS - 1, Math.floor((sx0 - 2) / ROAD_PX))); for (let x = 2 + gx * ROAD_PX; x <= 2 + gx * ROAD_PX + 14; x++) for (let y = by0; y <= H - 2; y++) toDirt(x, y, dz); }
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (conv.has(c.y * W + c.x) || conv.has(c.y * W + c.x + 1)) { set(c.x, c.y, T_G); set(c.x + 1, c.y, T_G); cars.splice(i, 1); } }
  }
  const [hx0, hy0] = spots[si], hatchUp = hy0 > H / 2;
  const hatch = { tx: hx0 - 1, ty: hatchUp ? hy0 + 1 : hy0 - 2, w: 3, h: 2, up: hatchUp };
  for (let y = hatch.ty; y < hatch.ty + 2; y++) for (let x = hatch.tx; x < hatch.tx + 3; x++) { set(x, y, T_FURN); furn[y * W + x] = FURN.HATCH; }
  for (let i = containers.length - 1; i >= 0; i--) if (get(containers[i].tx, containers[i].ty) === T_FURN && furn[containers[i].ty * W + containers[i].tx] === 11) containers.splice(i, 1);
  // 廢棄小鎮：可以從原路返回 → 地下室出口前面也是一個撤離點（門不會關）
  if (theme === 'town') extracts.push({ x: spawn.x, y: spawn.y, tx: sTile[0], ty: sTile[1], name: '地下室出口', found: true, hatch: true });
  // 出生點旁的補給箱：基本手槍＋手槍彈，避免死掉後什麼都沒有
  const sx = spots[si][0] + (spots[si][0] < W / 2 ? 2 : -2), sy = spots[si][1];
  containers.push({ kind: 'supply', name: CONTAINER_NAME.supply, tx: sx, ty: sy, x: sx * TILE + 8, y: sy * TILE + 9,
                    items: [makeItem('pistol_b'), makeItem('ammo_p', 30)], found: 0, revealT: 0, opened: false });
  // 守衛不要離出生點太近
  for (let i = guards.length - 1; i >= 0; i--) if (dist(guards[i], spawn) < 200) guards.splice(i, 1);
  // 第 157 項：警察局範圍裡只會有吐彈凝膠系（跳跳凝膠、晶盾獸、巨型晶殼獸不放在這裡）
  const inPolice = (px, py) => policeArea.some(([a, b, c, d]) => px >= a * TILE && px <= (c + 1) * TILE && py >= b * TILE && py <= (d + 1) * TILE);
  for (let i = guards.length - 1; i >= 0; i--) if (!['raider', 'spitlow'].includes(guards[i].type) && inPolice(guards[i].x, guards[i].y)) guards.splice(i, 1);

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
    seen.add(ds[0].join()); const q = [ds[0]];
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

  // 大樹清單（樹冠要每一幀畫在角色上面）；樹冠會蓋到建築的就改成灌木（樹冠不能蓋到屋頂上）
  const trees = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (get(x, y) === T_TREE) {
    // 第 197 項：樹冠實際畫出來的範圍（含深色外框）是左右各 2 格、往上 3 格（最上面那格只佔 4 像素）
    // 以前只檢查左右各 1 格、往上 2 格 → 房子在樹的上方 3 格或斜上方時，樹冠被屋頂蓋掉一截
    const hitB = y < 4 || buildings.some(b => x + 2 >= b.x && x - 2 < b.x + b.w && y >= b.y && y - 3 < b.y + b.h);
    if (hitB) set(x, y, T_BUSH); else trees.push({ x, y, v: rnd(4) });
  }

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
  const M = { w: W, h: H, t, containers, spawn, extracts, camp, theme, buildings, doors, zone, fst, furn, lamps, guards, hatch, cars, trees, parkLots, bigCars, tracks, fountains, yards, basements, policeArea, gapTracks, tapeLv, arrowDir, workLights, fieldPaths, roadLines, barLines, uturns, parkGates: parkGatesL, organic: ORGANIC && theme === 'town' };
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

