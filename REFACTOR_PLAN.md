# REFACTOR_PLAN.md — 重構方向、目標結構、分階段執行與測試

> 前提（照你的要求）：
> - 保留所有現有功能、數值、手感；**不重寫、不換引擎**。
> - 每一階段都可以單獨測試、單獨回復。
> - 不為了好看而過度設計。
>
> 本文件只是計畫，**目前沒有修改任何程式碼**。

---

## 1. 總體方向

### 1.1 一句話

**先「搬家」再「整理」**：先把 index.html 原封不動地切成多個檔案（行為 100% 相同），再一個一個系統慢慢改善。

### 1.2 技術選擇：先用「多個普通 `<script>`」，暫時不要用 ES Module

| 方案 | 優點 | 缺點 | 建議 |
|---|---|---|---|
| **A. 多個普通 `<script src="...">`** | 全域變數行為完全不變；直接雙擊 index.html 就能玩（file://）；不需要安裝任何工具 | 還是全域；檔案載入順序要排好 | ✅ **第 1～6 階段採用** |
| B. ES Module（`import/export`） | 真正的模組邊界、沒有全域污染 | 用 file:// 直接開會被瀏覽器擋（CORS），必須開本機伺服器；面板裡的 `onclick="函式()"` 會全部失效 | 等耦合降低後再考慮（第 8 階段，可選） |
| C. 打包工具（Vite 等） | 可以輸出成單一 HTML、開發方便 | 要安裝 Node.js、學新工具 | 可選，和 B 一起 |

理由：目前程式有約 330 個全域函式、12 處 `onclick="..."`，而且函式之間互相直接呼叫。直接改成 ES Module 等於同時改幾百個地方，風險太高。方案 A 可以**不改任何一行邏輯**就完成拆檔。

### 1.3 不建議做的事

- ❌ 改成 class 繼承架構、ECS、狀態管理框架——對這個規模是過度設計。
- ❌ 一次把 `genMap` 拆完——它是全遊戲最複雜、最容易壞的地方，放在最後。
- ❌ 拆檔的同時「順便」改寫邏輯——搬家和整理一定要分開做，出問題才知道是哪一步造成的。
- ❌ 把 `Math.random` 換成別的、調整任何數字——會改變手感與掉落。

---

## 2. 目標資料夾結構

```
TKV/
├─ index.html              只剩 HTML 結構＋依順序載入的 <script>
├─ css/
│  └─ style.css            原本第 7–182 行
├─ js/
│  ├─ core/
│  │  └─ util.js           $, rnd, ri, rr, dist, clamp, pickWeighted
│  ├─ data/                ★ 純資料（之後新增內容主要改這裡）
│  │  ├─ items.js          ITEMS, ICON, PIX_DRAW(+PIX 產生), TYPE_NAME, PACK, PACK_SIZE
│  │  ├─ weapons.js        WEAPONS, ADS, KICK, 後座力常數, SIGHT, GUN_SPR
│  │  ├─ enemies.js        ENEMY, MON, 敵人掉落表(新), 經驗表(新)
│  │  ├─ loot.js           LOOT(+金幣追加), CONTAINER_NAME, 容器數量表(新)
│  │  ├─ maps.js           MAPS
│  │  ├─ economy.js        SHOP, FACILITIES, SELL_RATE
│  │  ├─ tasks.js          TASKS
│  │  ├─ talents.js        TALENTS, TALENT_TREES, 等級公式
│  │  ├─ tiles.js          T_* 格子種類、FURN 家具代號表(新)、solidMove/solidSight
│  │  └─ hideout.js        STATIONS, TRADER, BED_WAKE, OX
│  ├─ systems/             ★ 不碰畫面的規則
│  │  ├─ inventory.js      makeItem, addItem, moveItem, takeFrom, sortList, equipPack...
│  │  ├─ save.js           newSave, fixSave→migrate, loadSave, writeSave, 資料夾、匯入匯出
│  │  ├─ progression.js    levelInfo, TL, talentPoints, addXP 的存檔部分
│  │  ├─ quests.js         任務進度（擊殺、撤離、交付、領獎）(新，從各處收集)
│  │  └─ clock.js          clockH, periodAt, nightK...
│  ├─ world/
│  │  ├─ collision.js      FLOOR, tileAt, tileT, hitsWall, rails, moveEnt, los, findOpen
│  │  ├─ floors.js         樓梯、樓層切換、wellOf, stairPath...
│  │  ├─ mapgen/           genMap 拆開後（第 7 階段）
│  │  │  ├─ genMap.js      主流程（呼叫下面的步驟）
│  │  │  ├─ pathing.js     carvePath, 可達性檢查
│  │  │  ├─ buildings.js   building, makeMarket, makeOffice, makePolice, makeWarehouse...
│  │  │  ├─ outdoor.js     makePark, makeGarden, makeLot, makeParkingLot...
│  │  │  ├─ town.js        organicTown＋舊的方格小鎮
│  │  │  ├─ forest.js      林場
│  │  │  └─ placement.js   出生點、撤離點、封鎖線、檢查站、車輛、守衛、容器
│  │  └─ maprender/        renderMapCanvas 與各種地圖外觀小工具
│  ├─ game/
│  │  ├─ state.js          state, R, M, player, ui（集中宣告）
│  │  ├─ player.js         newPlayer, updatePlayer, 射擊、換彈、治療、翻滾
│  │  ├─ throwables.js     throwItem, updateThrows, 圓盤
│  │  ├─ combat.js         damagePlayer, damageEnemy, killEnemy, updateBullets
│  │  ├─ enemyAI.js        makeEnemy, updateEnemy, updateLunge, updateRiot, enemyShoot
│  │  ├─ raid.js           startRaid, update, endRaid, updateDown, finishRaid
│  │  ├─ hideout.js        genBasement, enterHideout, updateHome, 靶場
│  │  └─ transition.js     iris, 讀取畫面
│  ├─ render/
│  │  ├─ sprites.js        角色、怪物、槍、容器
│  │  ├─ lighting.js       視野、黑暗、路燈
│  │  ├─ roofs.js          外牆、屋頂
│  │  ├─ draw.js           draw, drawHome, drawFx, drawCrosshair...
│  │  └─ hud.js            updateHUD, updateHomeHUD, drawMapWin
│  ├─ ui/
│  │  ├─ panels.js         showScreen, closeWindows, refreshPanels, cellHTML, render*
│  │  ├─ actions.js        handleAct 拆成動作表（第 5 階段）
│  │  ├─ contextMenu.js    右鍵選單、拆分
│  │  ├─ drag.js           拖曳
│  │  ├─ title.js          renderTitle, 重置確認
│  │  └─ cheat.js          金手指
│  ├─ audio.js
│  ├─ input.js             keys, mouse, 事件
│  └─ main.js              resize, loop, 進入點
└─ docs/（這四份分析文件可以放這裡）
```

> 說明：這是**最終**目標。第 2 階段只要先拆成約 10 個大檔案（對應原本的 9 個分區），之後再慢慢細分，不必一步到位。

---

## 3. 分階段執行順序

每一階段的格式：**做什麼 → 為什麼放這個順序 → 風險 → 怎麼測 → 怎麼回復**。

### 第 0 階段：準備（不改遊戲程式）

**做什麼**
1. 建立版本控制（`git init`），把目前的 index.html 當成第一個版本。用 `.gitignore` 排除 Godot 執行檔（180 MB，不需要進版控）。
2. 另外複製一份 `index_original.html` 當作永遠可以對照的原版。
3. 準備**測試用存檔**：用遊戲內「匯出存檔」存幾份不同進度的 `save.json`（新檔、中期、有天賦和設施、任務做到一半、背包有空格），放在 `test_saves/`。
4. 寫好「手動測試清單」（見第 5 節）。

**風險**：無。
**回復**：不需要。

---

### 第 1 階段：拆出 CSS

**做什麼**：第 7–182 行搬到 `css/style.css`，index.html 改成 `<link rel="stylesheet" href="css/style.css">`。
**為什麼先做**：最簡單、和 JS 完全無關，用來確認「拆檔後直接雙擊打開還能玩」這件事。
**風險**：極低（只有路徑錯誤）。
**測試**：畫面樣式是否完全相同（標題、背包、商店、結算）。
**回復**：`git revert`。

---

### 第 2 階段：JS 原封不動切成多個檔案（只剪下貼上）

**做什麼**
- 依照原本的分區切成約 10 個檔：`util.js`、`data.js`、`inventory_save.js`、`mapgen.js`、`maprender.js`、`raid.js`、`render.js`、`hideout.js`、`ui.js`、`audio.js`、`main.js`。
- index.html 依**原本的順序**載入它們。
- `'use strict'` 每個檔案開頭都要加。
- **一行邏輯都不改**。

**為什麼這個順序**：之後所有改善都需要「檔案比較小」才好做；而純搬移可以用「和原版逐字比對」來確認沒有改到東西。

**風險與注意**
- 頂層 `const`/`let` 在多個普通 script 之間是共用的（同一個全域範圍），所以行為不變。✔
- **執行順序**：有幾個地方在「載入時」就執行程式，順序不能錯：
  - 384 行：產生 `PIX` 圖示（需要 DOM 已存在 → script 要放在 body 結尾，跟現在一樣）。
  - 459 行：`WEAPONS[k].ads = ADS[k]`。
  - 509 行：`LOOT[k].push(['coin'...])`。
  - 651 行：`let save = loadSave()`（需要 `makeItem` 已定義）。
  - 7454 行：`STATIONS` 加上 `OX`。
  - 8263 行起：面板事件監聽（需要 DOM）。
  - 8508 行：`if (!CHEAT) $('cheatBtn').remove()`。
  - 最後：`resize()`、`showScreen('title')`、`requestAnimationFrame(loop)` 必須是最後一個檔。
- 宣告在後面、被前面函式使用的變數（例如 `keys`、`mouse` 在檔案最後才宣告）：只要「呼叫」發生在全部載入之後就沒問題，現況就是如此。

**測試**：完整跑一次手動測試清單；打開瀏覽器開發者工具（F12）確認 Console 沒有紅字。
**回復**：`git revert`，或直接改回原版 index.html。

---

### 第 3 階段：整理資料表（只移動＋命名，不改數值）

**做什麼**
1. 把散在各處的資料表集中到 `js/data/`（見第 2 節清單）。
2. **家具代號表**：建立 `FURN = { SHELF: 1, REGISTER: 2, ..., HATCH: 11, BARRIER_A: 12, ..., FENCE: 40, CELL_DOOR: 56, ... }`，把 `isBarrier`、`DECO_FURN`、`LOW_FURN`、各 `=== 數字` 的地方換成名稱。**數字本身不變**，存在地圖陣列裡的值也不變。
3. 把寫死在程式裡的「表格型」資料抽成資料：
   - `killEnemy` 的經驗值表、掉落 if 鏈、金幣表 → `ENEMY_REWARDS`。
   - `rollLoot` 的數量 if 鏈 → `LOOT_COUNT`。
   - `gunLen`、`muzzleDist` 的武器判斷 → 放進武器資料。

**為什麼這個順序**：資料表是最安全的部分（大多是 `const`），整理後新增武器／敵人／容器馬上變簡單，**投資報酬率最高**。

**風險**
- 抽出掉落表時，機率與順序必須完全一樣（隨機數呼叫的次數和順序也盡量一致）。
- 家具代號替換時漏掉一處 → 某種家具碰撞或畫法錯誤。建議用「搜尋所有 `furn[`」逐一確認。

**測試**：手動測試清單＋特別檢查：擊殺每種敵人看殘骸內容是否合理、打開各種容器、警察局拒馬／倉庫鐵網是否還能擋路。
**回復**：`git revert`。

---

### 第 4 階段：存檔系統強化（最重要的「防未來出錯」）

**做什麼**
1. **加上資料版本號**：`save.v = 2`（舊存檔沒有 `v` 視為 1）。
2. **把 `fixSave` 改成「遷移表」**：
   ```
   MIGRATIONS = [
     /* v1 → v2 */ s => { 原本 fixSave 做的所有事; 補 task.ext、won; },
     /* v2 → v3 */ s => { 未來新增欄位時加在這裡 },
   ]
   ```
   每次新增欄位就加一條，舊存檔一路升級上來。
3. **深層預設值**：`fac` 用「預設值合併」而不是 `s.fac || {...}`，新增設施時舊存檔自動補 0。
4. **物品驗證**：讀檔時移除 `ITEMS` 裡找不到的物品（並跳出提示），避免整個遊戲因一個錯誤 id 而壞掉。
5. **任務改用 id 記錄**：每個任務加上 `id`（例如 `'first_hunt'`），存檔存 `task.id` 而不是陣列索引；遷移時把舊的 `idx` 換成對應的 `id`。之後就能在任務鏈中間插入新任務。地圖同理（`MAPS` 加 `id`，`TASKS` 的 `map: 1` 改成 `map: 'forest'`）。
6. **`writeSave` 不直接呼叫 `toast`**：改成回傳成功／失敗或傳入一個失敗時的回呼，讓存檔模組不依賴 UI。
7. **保留不可改變的語意**：出擊開始時清空 `save.loadout` 並存檔；出擊中途不存檔；`finishRaid` 才寫回。

**為什麼這個順序**：之後所有新功能都會碰到存檔，越早穩固越好；但它需要第 3 階段的資料表（任務 id）。

**風險**
- 遷移寫錯會**破壞玩家存檔** → 一定要用第 0 階段準備的測試存檔逐一匯入測試。
- 讀檔前先把原始 JSON 備份到另一個 localStorage key（例如 `sdc_demo_v1_backup`），出事可以救回。

**測試**
- 匯入每一份測試存檔：金錢、等級、天賦、設施、任務進度、倉庫、裝備、時鐘都要和匯入前一致。
- 新存檔：從頭玩到第一個任務完成。
- 故意在 save.json 放一個不存在的物品 id，確認遊戲不會壞、會提示。
- 資料夾存檔（Chrome／Edge）與匯出／匯入都試一次。

**回復**：`git revert`；玩家存檔用備份 key 還原。

---

### 第 5 階段：拆開大型「混合」函式（不改行為）

**做什麼**（每一項分開提交）
1. **`handleAct` → 動作表**：
   ```
   const ACTIONS = { take(el, i, p) {...}, put(...) {...}, buy(...) {...}, ... };
   function handleAct(act, el) { ...; ACTIONS[act]?.(el, i, p); 原本結尾的存檔＋重畫 }
   ```
   每個動作的內容**原封不動搬進去**。同時把「錢夠不夠」等檢查補進 `upgrade`、`respec` 動作本身（UI 的 disabled 保留）。
2. **`draw()` 裡的狀態更新搬到 `update()`**：`updateSeenBarriers`、`updateLampSparks` 改在 `update` 呼叫（注意 `updateLampSparks` 原本只在 `state === 'raid'` 時執行，`updateSeenBarriers` 每 10 幀一次的節奏要保持）。
3. **任務進度集中**：建立 `quests.js`，提供 `onKill(enemy)`、`onExtract()`、`canClaim()`、`claim()`；`killEnemy`、`finishRaid`、`handleAct('claim')`、`renderCRT` 改成呼叫它們。
4. **`finishRaid` 分成兩半**：`settleRaid(ok)`（純計算＋改存檔，回傳結果物件）和 `showRaidResult(result)`（組 HTML）。
5. **`killEnemy`** 的掉落改成讀第 3 階段的 `ENEMY_REWARDS`。
6. **撬牢門**（`nearLockedDoor`/`updatePry`/`startPry`）從地圖外觀區移到 `floors.js`。

**為什麼這個順序**：這些是「每次加新內容都要碰」的函式；拆開後新增任務類型、敵人、商店規則會簡單很多。

**風險**
- `handleAct` 有些動作中途 `return`（跳過最後的存檔與重畫，例如 `use`、`sleepGo`、`go`、`cancel`、`reset`，以及卸下裝備時「背包滿了」的提示）。拆成動作表時**每個 `return` 的語意都要保留**（例如讓動作回傳 `'skip'`）。
- 搬動 `updateLampSparks` 可能讓火花的頻率改變（如果 update 和 draw 的呼叫次數不同）——目前兩者每幀各一次，應該相同，但要實際看。

**測試**：手動測試清單的「藏身處」「背包操作」「任務」整段；夜晚看路燈火花；地圖（M）上看封鎖線是否還會被記錄。
**回復**：每一小項各自 `git revert`。

---

### 第 6 階段：降低全域耦合（挑重點，不追求全部）

**做什麼**
1. **集中宣告核心狀態**：`state`、`R`、`M`、`player`、`ui`、`FLOOR`、`keys`、`mouse` 都放到 `game/state.js`，並且在檔案裡寫清楚「誰可以寫入」。
2. **`isBag` 不再偷看 `player`**：改成在背包陣列上加一個標記（例如 `bag.fixed = true`），或由呼叫端傳參數。這樣背包模組完全不依賴角色。
3. **裝備同步**：把 `newPlayer`／`syncLoadout`／`startRaid` 清空／`finishRaid` 寫回這 4 個地方共用的欄位清單抽成一個 `LOADOUT_FIELDS`，新增裝備欄只要改一處。
4. **`FLOOR` 的使用改成「包起來」**：新增 `withFloor(fl, fn)` 小工具，取代手動「設 FLOOR → 做事 → 還原」，減少忘記還原的機會。**`tileT` 本身不改**。
5. **靶場的假 `R`**：至少在 `enterHideout` 建立時用同一個 `makeRaidState({ free: true, ... })` 函式，確保欄位齊全（現在出擊有的欄位如 `drops`、`kills` 靶場沒有）。

**風險**：中等。這些改動會碰到很多呼叫點。每一項都要小步提交。
**測試**：完整手動測試清單；特別測二樓、地下室（樓層）、靶場。
**回復**：逐項 `git revert`。

---

### 第 7 階段：拆開 `genMap`（最後、最小心）

**做什麼**
1. 先把 `genMap` 的區域變數（`t`、`zone`、`fst`、`furn`、`W`、`H`、`buildings`、`containers`、`doors`、`cars`、`lamps`、`guards`……約 40 個）收進一個**生成上下文物件** `G`。巢狀函式改成接收 `G` 的普通函式。
2. 依照第 2 節的 `mapgen/` 結構逐檔搬出（一次搬一個建築類型）。
3. `genMap` 本身變成「步驟清單」：
   ```
   地形與建築(依 theme) → 室內家具與容器 → 出生點 → 檢查站 → 撤離點 → 封鎖線
   → 車輛 → 樹 → 可達性 → 地下室出口 → 補給箱 → 守衛過濾 → 窗戶 → 二樓 → 地下室 → 最後檢查
   ```
4. 建立 **theme 註冊表**：`MAP_THEMES = { town: generateTown, forest: generateForest }`，新地圖只要新增一個生成函式和一筆 `MAPS` 資料。
5. `renderMapCanvas` 同樣依 theme／圖層拆分（地面、道路、建築、裝飾）。

**為什麼放最後**：它最大、最複雜、亂數決定一切，最難驗證「有沒有改壞」。前面的階段完成後，你會對程式更熟，也有完整的測試習慣。

**風險**：高。
- 巢狀函式之間共用變數的關係很多，漏收一個變數就會壞。
- 地圖是隨機的，很難逐張比對。

**降低風險的方法**
- **加一個「固定亂數種子」的除錯模式**（例如網址 `?seed=123`）：只在網址有 `seed` 時用可重現的亂數，平常仍用 `Math.random`，所以**正常遊玩完全不受影響**。重構前後用同一個種子產生地圖，把 `M.t`、`M.furn`、`M.containers` 的內容比對（例如算出雜湊值），一樣就代表沒改壞。
- 每搬出一個建築類型就比對一次。

**測試**：種子比對＋實際玩小鎮與林場各數場（含 `?grid` 舊小鎮，如果還要保留它）。
**回復**：逐項 `git revert`。

---

### 第 8 階段（可選）：ES Module＋打包

只有在前面都完成、全域耦合已經大幅降低後才考慮：
- 改用 `import/export`，用 Vite 等工具開發。
- 用打包外掛輸出**單一 HTML**，保留「一個檔案就能玩」的優點。
- 面板的 `onclick="..."` 全部改成事件委派（`data-act`，現在大部分已經是）。

如果你一直是直接雙擊 index.html 遊玩、也沒有多人協作的需要，**這一階段可以永遠不做**。

---

## 3.5 進度紀錄

| 階段 | 狀態 | 備註 |
|---|---|---|
| 0 | ✅ 完成 | 測試存檔先跳過（遊戲內容還沒完整，使用者決定之後再補） |
| 1 | ✅ 完成 | CSS → `css/style.css` |
| 2 | ✅ 完成 | JS → `js/01_util.js`～`js/11_main.js`（普通 `<script>`，順序不能改） |
| 3 | ✅ 完成 | 家具代號表 `FURN`（`04_mapgen.js`）、`ENEMY_REWARDS`、`LOOT_COUNT`（`02_data.js`）。武器外觀原本就是資料表（`GUN_SPR`），沒有搬；其他散在各檔的顏色表也沒有搬（只跟外觀有關，搬了沒有好處） |
| 4 | ✅ 完成 | 存檔加 `v`（目前第 2 版）＋ `MIGRATIONS` 升級表（`03_inventory_save.js`）；任務改用 id 記錄（`TASKS[].id`，舊存檔靠固定的 `TASK_ORDER_V1` 對照）；`MAPS[].id`、任務的 `map` 改填地圖 id；讀檔時拿掉不存在的物品並提示；升級前、讀檔失敗時自動備份到 `sdc_demo_v1_backup_v1`／`sdc_demo_v1_broken`；`writeSave` 改用 `onSaveFail` 通知介面。**沒做**：資料夾裡的 save.json 升級前不另外備份（瀏覽器裡的備份還在） |
| 5 | ✅ 完成 | `handleAct` → 動作表 `ACTIONS`（`09_ui.js`，提早結束用 `return STOP`）；`upgrade`／`respec`／`claim` 補上條件檢查；新檔 `js/03b_quests.js` 集中任務規則（`questOnKill`、`questOnExtract`、`questCanClaim`、`questClaim`，以及 `countHome`／`takeHome`）；`finishRaid` 拆成 `settleRaid`＋`showRaidResult`；`draw()` 不再改狀態，改由主迴圈在畫完後呼叫 `updateRaidVisuals()`（電火花晚一幀出現，看不出差別）；撬牢門從 `05_maprender.js` 搬到 `06_raid.js` |
| 6 | ✅ 完成 | 新檔 `js/02b_state.js`：集中宣告 `state`、`R`、`M`、`player`、`ui`、`FLOOR`、`keys`、`mouse`、`cam`，並寫明「誰可以改」；`withFloor(fl, fn)` 取代手動存回樓層（2 處）；`makeRaidState()` 讓出擊和靶場的 `R` 用同一份基本欄位（欄位和原本完全相同）；`isBag` 改看背包陣列上的標記（`markFixedSlots`，`newPlayer` 設定），不再偷看 `player`；出戰裝備的 `loadoutEmpty`／`loadoutFromPlayer`／`syncLoadout` 集中在 `03_inventory_save.js`。其他 18 處「設定 FLOOR 後直接使用」的寫法保留（它們本來就不需要換回） |
| 7 | ✅ 完成（7-6 未做） | 7-1：`genMap` 分流（`MAP_GENERATORS`、`mapDefaults`）＋ `MAP_SPEC.md`；7-2／7-3：生成物件 `G`（`js/mapgen/ctx.js`），15 個建築／區域函式搬到 `js/mapgen/` 的 12 個檔案；7-4／7-5：主流程拆成地形（`town_organic`、`town_grid`、`forest`）＋ 12 個步驟（`placement`、`floors`、`finalize`），`genBuiltinMap` 只剩 30 行的流程。所有函式內容不改，只在開頭取出變數、結尾放回後面要用的變數；舊方格小鎮的 `makeLine` 用包裝函式在呼叫時補上 `extracts`、`sTile`。驗證：74 張地圖（小鎮 40、林場 30、舊方格小鎮 4）的完整資料和原版完全相同。7-6（拆 `renderMapCanvas`）沒做，等要改地圖外觀時再做 |

## 4. 階段總覽

| 階段 | 內容 | 風險 | 預估改動範圍 | 對未來擴充的幫助 |
|---|---|---|---|---|
| 0 | 版本控制、測試存檔、測試清單 | 無 | 0 行程式 | 讓之後每一步都可回復 |
| 1 | 拆 CSS | 極低 | 搬 176 行 | 小 |
| 2 | JS 剪貼成多檔 | 低 | 搬約 8,400 行，不改邏輯 | 中（好找程式） |
| 3 | 資料表集中、家具代號、掉落表資料化 | 低～中 | 約 300 行 | **大**（加武器／敵人／容器） |
| 4 | 存檔版本化與驗證、任務 id | 中 | 約 150 行 | **大**（防止舊存檔壞掉） |
| 5 | 拆 handleAct／finishRaid／killEnemy、任務集中、draw 去邏輯 | 中 | 約 500 行 | **大**（加任務、商店規則） |
| 6 | 核心狀態集中、背包去耦合、裝備欄共用清單、FLOOR 包裝 | 中 | 分散多處 | 中 |
| 7 | 拆 genMap／renderMapCanvas、地圖 theme 註冊 | 高 | 約 2,700 行 | **大**（加地圖） |
| 8 | ES Module＋打包（可選） | 中 | 全部 | 小～中 |

> 建議：**0 → 1 → 2 → 3 → 4 是最值得先做的一組**。做完之後，加新武器、敵人、任務已經會輕鬆很多。5～7 可以邊加新內容邊做（要加新地圖時才做第 7 階段）。

---

## 5. 測試方式

這個專案沒有自動化測試，也不建議一開始就寫大量測試。採用三層：

### 5.1 每次修改後：5 分鐘冒煙測試

1. 雙擊 index.html 打開，F12 開 Console，**全程不能出現紅字**。
2. 標題畫面：顯示金錢、等級、出擊次數正確；「繼續遊戲」進入藏身處。
3. 藏身處：走動、奔跑、翻滾；靶場射擊、換彈、丟手榴彈，離開靶場子彈還原。
4. 打開倉庫／商店／3D 列印機／CRT／藥水研究台／床／出口，各點一個動作。
5. 出擊小鎮：搜一個容器、拿東西、開背包（Tab）、看地圖（M）、殺一隻怪、上二樓。
6. 撤離成功，結算畫面正確，回藏身處後背包內容正確。
7. 重新整理網頁，確認進度還在。

### 5.2 每個階段結束：完整測試清單

在冒煙測試之外再加：
- **戰鬥**：5 種敵人各打一次（晶盾獸從正面與背面打、跳跳凝膠撲咬、巨型晶殼獸散射、小吐彈凝膠前搖）；閃光彈、香蕉皮、手榴彈自傷；腐蝕持續傷害；治療被打斷。
- **地圖**：小鎮與林場各一場；警察局地下室、撬牢門、二樓樓梯、怪物跟著上樓；夜晚路燈；撤離點綠煙；地下室出口原路返回。
- **背包**：拖曳交換、右鍵選單（丟掉、拆分、使用、退子彈）、換大／小背包時的溢出檢查、Ctrl＋左右鍵裝槍、醫療欄自動補充。
- **經濟**：買、賣、一鍵賣垃圾（任務物品保留）、升級設施、重置天賦、領任務獎勵。
- **死亡**：被打死 → 倒地動畫 → 結算 → 床邊醒來、裝備清空、經驗減半。
- **存檔**：匯出、匯入、資料夾存檔、重置存檔；出擊中途關網頁再打開 → 裝備遺失（設計如此）。
- **時間**：睡覺跳時間、晚上變暗。

### 5.3 存檔相容性測試（第 4 階段起每次都做）

- 把 `test_saves/` 裡每一份 save.json 匯入，檢查所有數值和物品沒變。
- 匯入後立刻匯出，比對兩份檔案（除了 `savedAt` 和新增的 `v` 欄位外應該一樣）。

### 5.4 地圖生成比對（第 7 階段）

- 用 `?seed=N` 產生地圖，比對重構前後的地圖資料雜湊值（N 取 5～10 個值，小鎮和林場各做）。
- ⚠️ 第 3 步實測發現：**光固定亂數還不夠**。程式裡有 19 處用 `.sort(() => Math.random() - .5)` 打亂順序，瀏覽器內建排序呼叫比較的次數不固定，同一組亂數也會產生不同地圖。比對時要暫時把 `Array.prototype.sort` 換成固定的插入排序，並暫時關掉 `renderMapCanvas`（它的圖片快取只在第一次產生，會多吃亂數）。第 3 步就是用這個方法比對 10 張地圖，新舊版完全相同。

---

## 6. 風險總表

| 風險 | 可能發生在 | 預防 |
|---|---|---|
| 載入順序錯誤導致 `undefined` | 第 2 階段 | 嚴格照原順序；列出所有「載入時執行」的程式（見第 2 階段） |
| 掉落機率、數值被不小心改到 | 第 3 階段 | 只移動不改值；移動前後用 diff 比對數字 |
| 舊存檔讀不進來或進度錯位 | 第 4 階段 | 測試存檔＋讀檔前自動備份原始 JSON |
| 「關網頁＝死亡」規則失效 | 第 4～6 階段 | 不在出擊中途寫檔；測試清單有這一項 |
| `handleAct` 中途 `return` 的語意遺失 | 第 5 階段 | 逐一列出有 `return` 的動作並保留 |
| 樓層 `FLOOR` 設定錯誤 | 第 6 階段 | `withFloor` 包裝；測二樓、地下室 |
| 地圖生成改壞且難以發現 | 第 7 階段 | 種子比對 |
| `onclick="..."` 在改 ES Module 後失效 | 第 8 階段 | 先全部改成 `data-act` 事件委派 |

---

## 7. 順手可以處理的小問題（不影響玩法）

以下是分析時看到、建議在對應階段一起處理的小事（**都需要你確認後才動**）：

1. `railCross`、`drawHuman`、`drawDog` 疑似沒有被呼叫，可以確認後刪除或標註保留。
2. `CHEAT = true`（金手指開著），正式發布前要改成 `false`。
3. `upgrade`、`respec` 只靠 UI 擋住「錢不夠」，建議在動作本身也檢查（第 5 階段）。
4. `?grid` 舊方格小鎮：如果確定不再使用，可以刪除以減少約 360 行維護量；如果要保留，需要確認它和後來新增的功能是否仍相容。
5. 程式註解裡的功能編號（第 1xx 項）很有價值，搬移時請保留。
