# MAP_SPEC.md — 地圖資料規格（新增地圖時看這份）

> 第 7 步建立。地圖產生函式回傳的物件（程式裡叫 `M`）要長什麼樣子。
> 遊戲其他部分（移動碰撞、怪物、搜刮、撤離、畫面、按 M 看的地圖）都從這個物件讀資料。

---

## 1. 新增一張地圖的流程

1. 在 `js/02_data.js` 的 `MAPS` 加一筆：
   ```js
   { id: 'harbor', name: '廢棄港口', desc: '……', theme: 'harbor', enemies: { raider: 10, dog: 8 } },
   ```
   - `id`：給任務等資料指定地圖用的名稱，**發布後不要改**
   - `theme`：這張地圖用哪個產生函式
   - `enemies`：遊蕩的怪物種類和數量（`startRaid` 會在屋外隨機放）
2. 在 `js/mapgen/` 新增一個檔案（例如 `harbor.js`），寫產生函式並登記：
   ```js
   MAP_GENERATORS.harbor = mapId => {
     const W = 100, H = 100, t = new Uint8Array(W * H);
     // ……產生地形、建築、容器、撤離點……
     return { w: W, h: H, t, spawn, extracts, containers };
   };
   ```
3. 在 `index.html` 加上 `<script src="js/mapgen/harbor.js"></script>`（要放在 `js/04_mapgen.js` 之後、`js/06_raid.js` 之前）。
4. 可以使用小鎮、林場拆出來的共用工具（見第 4 節）。

---

## 2. 必要欄位（一定要有）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `w`、`h` | 數字 | 地圖寬、高（格數；每格 `TILE` = 16 像素） |
| `t` | `Uint8Array(w*h)` | 每一格的地形：`T_G` 地面、`T_WALL` 牆、`T_FLOOR` 室內地板、`T_TREE` 樹幹、`T_CAR` 汽車、`T_FURN` 家具、`T_BUSH` 灌木、`T_BIG` 大車、`T_WIN` 窗戶（見 `04_mapgen.js` 開頭）。**最外圈要是牆** |
| `spawn` | `{ x, y }` | 出生點（像素座標，通常是 `格 * 16 + 8`） |
| `extracts` | 陣列 | 撤離點：`{ x, y, tx, ty, name: '撤離點', found: true }`（`x/y` 像素、`tx/ty` 格子；`found: true` 一開始就標在地圖上）。加上 `hatch: true` 是「按 E 確認的原路返回出口」 |
| `containers` | 陣列 | 容器：`{ kind, name, tx, ty, x: tx*16+8, y: ty*16+9, items: rollLoot(kind), found: 0, revealT: 0, opened: false }`。`kind` 要是 `LOOT` 裡有的種類 |

> 從出生點一定要走得到每個撤離點：可以用 `carvePath(t, W, H, 出生格, 撤離格, furn)` 保證。

---

## 3. 選用欄位（不提供會自動補空的）

由 `mapDefaults`（`04_mapgen.js`）補上。

| 欄位 | 預設 | 用途 |
|---|---|---|
| `theme` | `MAPS` 裡的 theme | 畫外觀時判斷 |
| `canvas` | 用 `renderMapCanvas` 以「林場的畫法」畫 | 整張地圖的外觀（一張大圖）。地面、物件長得不一樣時，自己畫一張 `w*16 × h*16` 的 canvas |
| `furn` | 全 0 | 每格的家具代號（`FURN`），影響畫法、子彈能不能穿過（`LOW_FURN`）、封鎖線（`isBarrier`） |
| `zone` | 全 0 | 地面種類（0 馬路／野外、1 人行道、2 院子、3 公園草地……），影響外觀和小地圖 |
| `fst` | 全 255 | 室內地板種類（255＝不是室內） |
| `doors` | 空 `Set` | 門的格子（`"x,y"` 字串），影響屋頂從門口看進去 |
| `buildings` | `[]` | 建築：屋頂、外牆、二樓（`b.up`）。結構複雜，建議用共用的 `building()` 工具產生 |
| `basements` | `[]` | 地下室（和二樓一樣是「另一層」） |
| `guards` | `[]` | 固定位置的怪物：`{ type: 'raider', x, y }`（像素座標）。**想在某處放王、守衛，放這裡就好** |
| `lamps` | `[]` | 路燈：`{ x, y, mode, seed }`（晚上會亮） |
| `cars`、`bigCars`、`trees` | `[]` | 汽車、大車、大樹（畫在角色上面的部分） |
| `hatch` | `null` | 出生點旁的地下室出口外觀（只有小鎮有） |
| `camp` | `null` | 林場營地範圍（`startRaid` 會在裡面放 2 隻巨型晶殼獸＋2 隻吐彈凝膠） |
| `policeArea` | `[]` | 這些範圍裡只會出現吐彈凝膠系怪物 |
| 其他（`parkLots`、`tracks`、`fountains`、`yards`、`gapTracks`、`workLights`、`fieldPaths`、`roadLines`、`barLines`、`uturns`、`parkGates`、`tapeLv`、`arrowDir`、`organic`） | 空 | 小鎮專用的外觀資料（停車格、輪胎痕、噴泉、封鎖線缺口……），新地圖通常用不到 |

遊戲執行中還會自己在 `M` 上加一些快取（`rails`、`barTiles`、`vehSorted`、`deco` 等），產生地圖時不用管。

---

## 4. 可以共用的工具

（7-2～7-5 拆完後，這一節會列出拆出來的共用工具：蓋建築、放容器、放守衛、找路、放撤離點、二樓與地下室……）

- `carvePath(t, W, H, a, b, furn)`：保證從 a 走得到 b（必要時砍樹、拆拒馬）
- `rollLoot(kind)`：依 `LOOT` 掉落表產生容器內容
- `solidMove(v)`、`solidSight(v)`：某種地形擋不擋路、擋不擋視線
