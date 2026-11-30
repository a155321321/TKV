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

## 4. 小鎮、林場的產生流程（第 7 步拆分後）

`js/04_mapgen.js` 的 `genBuiltinMap` 是一份「食譜」，依序呼叫：

| 步驟 | 檔案 | 內容 |
|---|---|---|
| `newGenCtx(mapId)` | `js/mapgen/ctx.js` | 建立空地圖（`t`、`zone`、`furn`……）和共用小工具，全部放在生成物件 `G` |
| 地形與建築 | `town_organic.js`（新小鎮）、`town_grid.js`（`?grid` 舊小鎮）、`forest.js`（林場） | 路網、大型建築、民房、樹林、營地 |
| `placeContainers` | `placement.js` | 民房、小木屋裡的容器；戶外散落的木箱 |
| `placeSpawn` | `placement.js` | 選出生點，清出空地 |
| `placeCheckpoints` | `placement.js` | 小鎮邊界的檢查站 |
| `placeExtracts` | `placement.js` | 2 個撤離點 |
| `placeBarriers` | `placement.js` | 封鎖線（舊小鎮用 `makeLine`、新小鎮用找路的方式） |
| `placeVehicles` | `placement.js` | 公車、貨車、路外的車 |
| `clearAndConnect` | `placement.js` | 清空撤離點周圍、大樹／灌木、保證走得到 |
| `placeHatchSupply` | `placement.js` | 地下室出口、補給箱、過濾守衛 |
| `addWindows` | `floors.js` | 一樓窗戶 |
| `addUpperFloors` | `floors.js` | 二樓、樓梯間、警察局地下室 |
| `collectTrees` | `finalize.js` | 大樹清單 |
| `finalCheck` | `finalize.js` | 每棟建築至少一個門走得到、每個箱子拿得到 |

各種建築、區域（在地形步驟裡被呼叫）：

| 檔案 | 函式 |
|---|---|
| `bld_market.js` | `makeMarket` 超市 |
| `bld_office.js` | `makeOffice`、`officeWing` 辦公室 |
| `bld_police.js` | `makePolice` 警察局 |
| `bld_warehouse.js` | `makeWarehouse` 廢棄大倉庫 |
| `bld_gasstation.js` | `makeGasStation` 加油站 |
| `bld_house.js` | `furnishHouse` 民房家具、`furnishCabin` 小木屋家具 |
| `areas_park.js` | `makePark`、`parkGates` 公園與入口 |
| `areas_parking.js` | `makeParkingLot` 大停車場 |
| `areas_construction.js` | `makeConstruction` 工地 |
| `areas_garden.js` | `makeGarden` 菜園 |
| `areas_lot.js` | `makeLot` 空地 |

**修改某種建築**：直接改對應的檔案。函式開頭的 `const { ... } = G;` 列出它用到的共用變數；如果改的時候用到新的共用變數（例如 `lamps`），要把名字加進這一行。

**流程中途產生的資料**（例如出生點 `spawn`、`sTile`，撤離點 `extracts`）：產生它的步驟在結尾用 `Object.assign(G, {...})` 放回 `G`，後面的步驟再從 `G` 取出。

## 5. 新地圖可以共用的工具

用 `const G = newGenCtx(mapId);` 建一個生成物件，就能用小鎮的所有小工具（新地圖的大小由 `MAPS` 的 theme 決定：`town` 是 124×124，其他是 104×104；要別的大小可以自己建陣列）：

- `G.building(x, y, w, h, type)`：蓋一棟建築（外牆、地板、門）
- `G.putFurn(x, y, w, h, FURN.xxx)`、`G.furnIf(...)`：放家具（`furnIf` 會先檢查放不放得下）
- `G.addContainer(kind, tx, ty)`：放一個容器（自動產生內容）
- `G.guard(type, x0, y0, w, h)`：在範圍內找一格放固定守衛
- `G.putCar(x, y, dir)`：放一台廢棄車
- `G.makeMarket(...)`、`G.makePolice(...)` 等：直接蓋一整棟現成的建築
- `carvePath(t, W, H, a, b, furn)`：保證從 a 走得到 b（必要時砍樹、拆拒馬）
- `rollLoot(kind)`：依 `LOOT` 掉落表產生容器內容
- `solidMove(v)`、`solidSight(v)`：某種地形擋不擋路、擋不擋視線

## 6. 檢查地圖有沒有改壞（給開發用）

`.claude/test_mapgen.js`（不在版本紀錄裡）可以用固定亂數產生多張地圖並算出指紋。**只在「重構、不改生成規則」時有用**；刻意修改生成規則後，指紋本來就會不同，要重新存基準。
