# PROJECT_ANALYSIS.md — 搜打撤 Demo 專案整體分析

> 分析對象：`D:\TKV\index.html`（8,673 行、約 677 KB）
> 分析日期：2026-12-01
> 本階段只做分析，**沒有修改任何遊戲程式碼**。
> 文中的行號（例：`index.html:651`）都是以目前這份 index.html 為準，之後改檔行號會變動。

---

## 1. 專案組成

| 項目 | 內容 |
|---|---|
| 檔案 | 只有一個 `index.html`（另外資料夾裡有 Godot 4.7.2 執行檔，但這個 Web 遊戲完全沒有用到） |
| 結構 | 第 1–182 行 CSS、第 184–241 行 HTML、第 243–8671 行 JavaScript（約 8,430 行，全部在同一個 `<script>`） |
| 外部依賴 | **沒有**。不用任何函式庫、框架、圖片檔、音效檔；所有圖示、像素圖、音效都是程式即時產生 |
| 模組系統 | 沒有。全部是「經典 script」，所有 `function` 與頂層 `const/let` 都是全域 |
| 執行方式 | 直接用瀏覽器開檔即可（`'use strict'`；網址加 `?grid` 會改用舊的小鎮生成方式） |
| 程式碼規模 | 282 個頂層函式（含箭頭函式約 330 個）、約 120 個頂層常數／變數 |

### 1.1 畫面層（Canvas 與 DOM）

| 層 | 元素 | 用途 |
|---|---|---|
| 遊戲畫面 | `<canvas id="game">` 480×270 | 低解析度像素畫面，用 CSS 放大（`resize()` 取整數倍） |
| 文字層 | `<canvas id="labels">` | 高解析度的建築招牌文字 |
| 黑暗層 | `<canvas id="fog">` | 視線外的黑暗、準心、投擲物圓盤（藏身處時也拿來畫準心） |
| 轉場層 | `<canvas id="iris">` | 黑幕縮成圓圈的轉場、讀取畫面 |
| 地圖視窗 | `<canvas id="mapCv">` | 按 M 打開的大地圖 |
| DOM UI | `#hud`、`#leftPanel`、`#rightPanel`、`#centerWin`、`#ctxMenu`、`#splitWin`、`#tip`、`#result`、`#title` | 背包、倉庫、商店、任務、天賦、右鍵選單、結算、標題（存檔選單） |

### 1.2 程式內部分區（原作者自己的註解分區）

| 區塊 | 行號範圍 | 行數 | 內容 |
|---|---|---|---|
| 1. 工具函式 | 253–265 | 13 | `$`、`rnd`、`ri`、`rr`、`dist`、`clamp`、`pickWeighted` |
| 2. 遊戲資料 | 267–551 | 285 | 物品、圖示、天賦、武器、敵人、掉落表、地圖、商店、設施、任務 |
| 3. 背包與存檔 | 553–753 | 200 | 物品清單操作、存檔讀寫、資料夾存檔、匯入匯出、標題畫面 |
| 4. 地圖產生 | 755–4688 | **3,934** | `genMap`（約 1,970 行）、地圖靜態圖 `renderMapCanvas`（約 720 行）、大量繪圖小工具 |
| 5. 出擊邏輯 | 4689–5878 | 1,190 | 碰撞、玩家、射擊、投擲、敵人 AI、子彈、樓梯、撤離、轉場、死亡、結算 |
| 6. 畫圖 | 5879–7436 | 1,558 | 角色／怪物、日夜、視野與黑暗、屋頂、主繪圖 `draw()`、HUD、地圖視窗 |
| 7. 藏身處 | 7437–7731 | 295 | 地下室地圖、設備（station）、靶場 |
| 8. 介面 | 7732–8529 | 798 | 面板、格子、商店／倉庫／任務／天賦／睡覺／出口、`handleAct`、右鍵選單、拖曳、金手指 |
| 音效 | 8530–8580 | 51 | WebAudio 即時合成 |
| 9. 輸入與主迴圈 | 8582–8671 | 90 | 鍵盤滑鼠事件、`resize`、`loop` |

> 結論：**第 4 區（地圖產生＋地圖外觀）佔了全部 JS 的將近一半**，是最大也最難動的一塊。

---

## 2. 遊戲狀態機（實際程式）

全域變數 `state`（`index.html:4690`）決定目前畫面：

```
'title'（存檔選單）
   └─ 繼續遊戲 / 選資料夾 / 匯入 → showScreen('hideout')
'hideout'（藏身處，可走動、有靶場）
   └─ 出口 → handleAct('go') → irisClose → startLoading → startRaid(mapId) → state='raid'
'raid'（出擊）
   ├─ 撤離成功 endRaid(true)  ┐
   └─ 死亡     endRaid(false) ┴→ （倒地動畫 updateDown）→ irisClose → finishRaid → state='result'
'result'（結算／通關畫面）
   └─ backToHideout() → showScreen('hideout')
```

主迴圈 `loop()`（`index.html:8649`）依 `state` 呼叫：
- raid：`update(dt)` 或 `updateDown(dt)` → `draw()` → `drawDownFx()` → `updateHUD()` →（地圖開著時）`drawMapWin()`
- hideout：`updateHome(dt)` → `drawHome()` → `updateHomeHUD()`
- 永遠：`drawIris(dt)`；遊戲時鐘 `save.clock` 每幀前進。

---

## 3. 已確認存在的系統（以程式碼為準）

| 系統 | 確認位置（代表函式） | 備註 |
|---|---|---|
| 角色移動、奔跑、耐力、翻滾 | `updatePlayer`、`startRoll`、`moveEnt`、`cornerSlide` | 出擊與藏身處共用 |
| 射擊、瞄準、後座力、爆擊、換彈 | `fire`、`currentSpread`、`kickCrosshair`、`critTarget`、`startReload` | 霰彈槍單發裝填 |
| 投擲物（手榴彈、閃光彈、香蕉）與選擇圓盤 | `throwItem`、`updateThrows`、`wheel*` | 長按 G 開圓盤 |
| 治療、醫療欄 | `startHeal`、`healFrom`、`refillMed`、`equipMed` | |
| 敵人 AI（5 種） | `updateEnemy`、`updateLunge`、`updateRiot`、`enemyShoot` | raider／spitlow／dog／heavy／riot |
| 子彈與碰撞、視線 | `updateBullets`、`blocksShot`、`los`、`hitsWall` | |
| 多樓層（二樓、地下室、樓梯、扶手） | `tileT`、`FLOOR`、`stairSwitch`、`stairPath`、`railHit` | 透過全域 `FLOOR` 切換 |
| 程序生成地圖（小鎮、林場） | `genMap`、`organicTown`、`make*` 系列、`carvePath` | 小鎮有新（organic）/舊（?grid）兩套 |
| 容器、搜刮、掉落表 | `rollLoot`、`openLoot`、`renderLootPanel`、`lootTakeNext` | 依稀有度逐件「翻出」 |
| 地上掉落物 | `R.drops`、`pickUpDrop`、`drawDrops` | |
| 背包（固定格位）、倉庫、裝備 | `addItem`、`moveItem`、`removeAt`、`equipPack`、`equipTo` | 背包有 null 空格，倉庫沒有 |
| 拖曳、右鍵選單、拆分、整理 | `dropAction`、`openCtx`、`openSplit`、`sortList` | |
| 撤離（綠圈、地下室出口） | `nearestExtract`、`hatchAsk`、`extractTime`、`endRaid` | |
| 死亡、倒地動畫、結算 | `updateDown`、`drawDowned`、`finishRaid` | |
| 藏身處（地下室＋靶場） | `genBasement`、`enterHideout`、`updateHome`、`STATIONS` | |
| 商店（依工作台等級） | `renderShop`、`handleAct('buy'/'sell'/'sellJunk')` | |
| 設施升級（健身、醫療、工作台） | `renderPrinter`、`handleAct('upgrade')` | |
| 任務鏈（7 個） | `TASKS`、`renderCRT`、`killEnemy`、`finishRaid`、`handleAct('claim')` | |
| 等級、經驗、天賦 | `levelInfo`、`addXP`、`TALENTS`、`renderTalents` | |
| 日夜時鐘、睡覺、路燈 | `save.clock`、`nightK`、`lampLevel`、`renderSleep` | |
| 視野與黑暗（FOV） | `visionPoly`、`castRay`、`drawFog`、`updateView` | |
| 存檔（localStorage＋資料夾 save.json＋匯入匯出） | `writeSave`、`loadSave`、`fixSave`、`useFolder`、`exportSave` | |
| 轉場、讀取畫面 | `irisClose/Open/Swap`、`startLoading`、`drawLoading` | |
| 音效 | `audio`、`beep`、`sfxShot`、`spatial` | |
| 金手指（測試用） | `CHEAT`、`cheatMoney` | `CHEAT = true` 目前是開的 |

### 3.1 無法完全確認／需要標示的部分

- **林場地圖的生成細節**：只確認了它在 `genMap` 的 `else` 分支（`index.html:2083` 起）與營地 `camp` 的建立，沒有逐行驗證所有內容。
- **舊的方格小鎮（`?grid`）**：程式還在（`index.html:1722`），但它是否仍與後續新增的功能（檢查站、封鎖線新算法等）完全相容，**未實測**。
- **`renderMapCanvas` 的 720 行**：只確認它是「出擊前把整張地圖畫成一張大圖」，沒有逐行確認每一種地面／家具的畫法。
- **疑似沒用到的函式**（全檔只有定義、沒有呼叫）：`railCross`（註解自己寫了「目前沒用到」）、`drawHuman`、`drawDog`。刪除前應再確認。
- 第三張地圖 `MAPS[2]` 是 `locked: true` 的佔位，沒有內容。

---

## 4. 主要問題

### 4.1 架構面

1. **單一檔案、全部全域**：所有函式與狀態都在全域，任何函式都能讀寫任何狀態。檔案很大，找東西靠搜尋。
2. **`genMap` 是約 1,970 行的單一函式**，裡面有 20 個巢狀函式共用同一組區域變數（`t`、`zone`、`furn`、`buildings`、`containers`…）。它同時負責：地形、建築、室內、守衛、容器、出生點、撤離點、封鎖線、車輛、樹木、樓梯、二樓、地下室、可達性檢查。
3. **家具種類是「魔術數字」**：`furn` 陣列裡用 1～76 的數字代表家具，散落在 `isBarrier`（12、13、40）、`DECO_FURN`、`LOW_FURN`、地下室出口（11）、牢門（56）等地方，沒有統一的對照表。
4. **繪圖和邏輯混在一起**：
   - `draw()` 裡會呼叫 `updateSeenBarriers()`（改變狀態）和 `updateLampSparks()`（產生粒子）。
   - `damagePlayer`、`damageEnemy`、`killEnemy` 直接產生粒子、播音效、跳提示。
5. **一個 `R`（raid）物件被出擊和靶場共用**：藏身處也建立一個假的 `R`（`free: true`、`dmgLog`），射擊與投擲的程式靠 `R.free`、`e.target`、`state` 判斷自己在哪裡。
6. **`FLOOR` 全域被反覆改寫（共 20 處）**：碰撞、視線、子彈都依賴「現在 FLOOR 是誰」，每處理一個實體前都要先設定。忘記設定就會用錯樓層，是很容易出錯的隱性依賴。

### 4.2 UI／資料／邏輯混合

- `handleAct`（`index.html:8096`，約 150 行）是一個巨大的 if/else 分派器，**同時處理**：野外拿取、裝備、倉庫、商店買賣、設施升級、任務領獎、天賦、睡覺、出發、重置。裡面直接改 `save`、`player`、播音效、跳 toast、最後統一 `writeSave()` + `refreshPanels()`。
- **規則檢查只存在 UI 上**：例如升級（`upgrade`）和重置天賦（`respec`）的錢是否足夠，只靠按鈕 `disabled` 擋住；`handleAct` 本身不再檢查。未來如果用快捷鍵或其他地方呼叫，就可能讓錢變負數。
- 面板 HTML 用字串拼接，部分按鈕用 `onclick="函式名()"`（12 處 onclick＋1 處 onchange），依賴函式是全域的——**這是之後拆成 ES Module 時最容易壞掉的地方**。

### 4.3 存檔面（詳見 DEPENDENCY_MAP.md 第 5 節）

- 存檔就是把整個 `save` 物件 `JSON.stringify`，**沒有版本號**（`SAVE_KEY = 'sdc_demo_v1'` 是固定字串，不是資料版本）。
- 欄位補齊靠 `fixSave()` 手寫，新增欄位時很容易忘記補。例如 `save.task.ext`、`save.won` 都沒有在 `fixSave` 裡處理（目前靠 `undefined` 當 false 剛好能動）。
- 物品直接存 `{ id, n, mag }`，**如果之後改了物品 id 或刪除某個物品，舊存檔讀進來會在 `ITEMS[id]` 變成 `undefined` 時直接報錯**（`makeItem`、`rarity`、`label` 都沒有防護）。
- 藏身處時 `player.weapons`、`player.bag` 和 `save.loadout.weapons`、`save.loadout.bag` 是**同一個陣列（共用參照）**，但 `pack`、`throwSel`、`med` 不是，要靠 `syncLoadout()` 手動寫回。新增一個裝備欄位時很容易漏掉同步。

### 4.4 擴充面（摘要；詳見 REFACTOR_PLAN.md 第 2 節）

- 新武器：要同時改 `ITEMS`、`WEAPONS`、`ADS`、`KICK`、`SIGHT`、`ICON`/`PIX_DRAW`、`GUN_SPR`、`gunLen`、`muzzleDist`，還有商店與掉落表。**散在 8 個以上的地方。**
- 新敵人：`ENEMY` 之外，`killEnemy` 的掉落與經驗、金幣表、`MON` 外觀、`updateEnemy` 的行為分支、警察局過濾名單都是寫死的 `if (e.type === ...)`。
- 新地圖：`genMap` 只認識 `'town'` 與「其他（林場）」，新的 theme 需要再塞進這個巨型函式。
- 新任務類型：任務進度散落在 `killEnemy`、`finishRaid`、`handleAct('claim')`、`renderCRT` 四處。

---

## 5. 優點（重構時要保留）

- **零依賴、單檔可直接打開**：部署極簡單，這個優點在重構後也可以透過「打包成單檔」保留。
- **資料表已經大致集中**：`ITEMS`、`WEAPONS`、`ENEMY`、`LOOT`、`TASKS`、`SHOP`、`FACILITIES`、`TALENTS` 都在第 2 區，是很好的拆分起點。
- **註解非常完整**，每個功能都有編號（第 1xx 項），方便追溯。
- **背包操作函式小而純**（`addItem`、`moveItem`、`takeFrom` 等），幾乎可以原封不動搬成模組。
- 存檔已經有 localStorage＋資料夾雙備份、匯入匯出，基本可靠。

---

## 6. 是否需要重構？

**需要，但應該「漸進式拆檔」，不是重寫。**

理由：
- 目前功能已經很多，且還要繼續加武器、敵人、地圖、任務；繼續塞在單檔，每次修改的風險和找程式的成本都會持續上升。
- 但遊戲已經能正常遊玩，大規模重寫會破壞手感與數值。因此建議：
  1. 先建立「可以驗證沒壞」的測試方式（手動測試清單＋存檔相容性檢查）。
  2. 先搬**純資料**和**純函式**（風險最低）。
  3. 再處理存檔版本化。
  4. 最後才逐步拆開 `genMap`、`handleAct`、`draw` 這些大函式。

詳細步驟見 **REFACTOR_PLAN.md**。
