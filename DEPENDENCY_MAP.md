# DEPENDENCY_MAP.md — 系統依賴、全域變數與資料流

> 行號以目前 `index.html` 為準。本文件只描述**現況**，改善方式見 REFACTOR_PLAN.md。

---

## 1. 系統依賴總覽

箭頭 `A → B` 表示「A 會直接呼叫 B 或讀寫 B 的狀態」。

```
                        ┌──────────────┐
                        │  資料表       │  ITEMS / WEAPONS / ENEMY / LOOT / TASKS / SHOP / FACILITIES / TALENTS / MAPS
                        └──────┬───────┘   （幾乎所有系統都讀）
                               │
  ┌──────────┐   save    ┌─────▼──────┐    player     ┌──────────────┐
  │ 存檔系統 │◄─────────►│ 物品/背包   │◄─────────────►│ 介面 (UI)    │
  │ writeSave│           │ addItem...  │               │ handleAct    │
  └────▲─────┘           └─────▲──────┘               │ render*      │
       │                       │                      └──┬───────▲───┘
       │ finishRaid            │ killEnemy 掉落           │ go       │ refreshPanels
       │ startRaid             │                        ▼          │
  ┌────┴─────────────┐   M  ┌──┴──────────────┐   R   ┌───────────┴──┐
  │ 出擊流程          │────►│ 戰鬥 / AI / 子彈 │◄─────►│ 繪圖 draw()  │
  │ startRaid/update │     │ updateEnemy...  │       │ (也改狀態!)  │
  │ endRaid/finish   │     └──┬──────────────┘       └──────┬───────┘
  └────┬─────────────┘        │ tileAt / los / hitsWall       │
       │ genMap               ▼                               │
  ┌────▼─────────────┐   ┌─────────────────┐                  │
  │ 地圖產生 genMap  │──►│ 碰撞/樓層        │◄─────────────────┘
  │ + renderMapCanvas│   │ FLOOR / tileT   │
  └──────────────────┘   └─────────────────┘

  任務系統：沒有自己的模組，散在 killEnemy、finishRaid、handleAct('claim')、renderCRT、junkPlan
  時鐘系統：save.clock 由 loop() 推進，被 nightK/lampLevel/drawFog/renderSleep/updateHomeHUD 讀取
  音效：beep() 被戰鬥、UI、AI 到處呼叫（約 50 處），spatial() 讀 player
```

### 1.1 依賴矩陣（列＝誰在用，欄＝被用的對象）

| 使用者＼被用 | 資料表 | 背包 | 存檔 `save` | 地圖 `M` | 碰撞 `FLOOR` | 戰鬥 `R` | `player` | UI／DOM | 音效 |
|---|---|---|---|---|---|---|---|---|---|
| 背包函式 | ✔ | — | | | | | ✔（`isBag`） | | |
| 存檔 | ✔ | ✔ | — | | | | | ✔（toast、title） | |
| 地圖產生 | ✔ | ✔（`rollLoot`） | | — | | | | | |
| 碰撞／樓層 | | | | ✔ | — | | | | |
| 玩家／戰鬥 | ✔ | ✔ | ✔（天賦、設施、loadout） | ✔ | ✔ | ✔ | ✔ | ✔（toast） | ✔ |
| 敵人 AI | ✔ | ✔（掉落） | ✔（任務、kills） | ✔ | ✔ | ✔ | ✔ | ✔（toast） | ✔ |
| 出擊流程 | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔（結算 HTML） | ✔ |
| 繪圖 | ✔ | | ✔（clock） | ✔ | ✔ | ✔（並修改） | ✔ | ✔（HUD） | |
| 藏身處 | ✔ | ✔ | ✔ | ✔（把 `M` 換成 HOME） | | ✔（假 R） | ✔ | ✔ | |
| UI／handleAct | ✔ | ✔ | ✔ | ✔（drop） | ✔（drop） | ✔ | ✔ | — | ✔ |

> 觀察：**玩家／戰鬥、出擊流程、UI 三者幾乎依賴所有東西**，是耦合最重的地方。真正「乾淨」的只有資料表、背包操作、工具函式。

### 1.2 循環依賴（現況）

因為全部是全域函式，執行上不會出錯，但**概念上**已有這些循環，拆成模組時必須切開：

1. **背包 ↔ 玩家**：`addItem/removeAt` 透過 `isBag()` 讀 `player`；`player` 又擁有 `bag`。
2. **存檔 ↔ UI**：`writeSave` 呼叫 `toast`；`useFolder/importSave` 呼叫 `showScreen`；`showScreen` 呼叫 `renderTitle`，`renderTitle` 讀 `save`。
3. **戰鬥 ↔ 出擊流程**：`damagePlayer` → `endRaid` → `finishRaid`；`update` 又呼叫 `damagePlayer`。
4. **繪圖 ↔ 邏輯**：`draw` → `updateSeenBarriers`、`updateLampSparks`（改 `R`、`M`）。
5. **UI ↔ 戰鬥**：`handleAct('use')` → `startHeal`；`startHeal` → `toast`；`handleAct('drop')` 直接改 `R.drops` 和 `FLOOR`。
6. **`closeWindows` ↔ 後面才宣告的函式**：用 `typeof closeCtx === 'function'`、`typeof cancelDrag === 'function'` 防止「還沒宣告」，代表作者已經碰過宣告順序問題。

---

## 2. 全域變數清單與耦合程度

### 2.1 核心可變狀態（最危險）

| 變數 | 宣告 | 內容 | 誰寫入 | 誰讀取 | 風險 |
|---|---|---|---|---|---|
| `save` | 651 | 整個存檔 | 存檔、`startRaid`、`finishRaid`、`killEnemy`、`handleAct`、拖曳、右鍵選單、`loop`（clock）、`cheatMoney` | 約 149 處 | 任何地方都能改，改了不一定會存 |
| `state` | 4690 | 目前畫面 | `showScreen` | 約 49 處判斷 | 很多函式靠 `state === 'hideout'` 改變行為（同一個函式兩種模式） |
| `M` | 4691 | 目前地圖（野外或藏身處） | `startRaid`、`enterHideout` | 約 353 處 | 藏身處和野外共用同一個變數，但欄位不一樣（藏身處沒有 `buildings` 等） |
| `R` | 4691 | 這場戰鬥的狀態 | `startRaid`、`enterHideout`、戰鬥、繪圖 | 約 260 處 | 靶場和出擊共用，靠 `R.free`、`e.target` 分辨 |
| `player` | 4691 | 角色 | `startRaid`、`enterHideout`、戰鬥、UI | 約 101 處（`player.`）＋大量 `p = player` | 藏身處時和 `save.loadout` 共用陣列 |
| `ui` | 4692 | 打開中的介面 | `closeWindows`、按鍵、`openLoot`、`openStation` | 約 85 處 | 戰鬥邏輯讀它來決定能不能移動 |
| `FLOOR` | 4697 | 目前計算用的樓層 | 20 處賦值（`updatePlayer`、`updateEnemy`、`update`、`updateThrows`、`handleAct('drop')`…） | `tileT` | **隱性參數**：呼叫碰撞函式前必須先設好，忘了就算錯樓層 |
| `keys`、`mouse` | 8583 | 輸入 | 事件 | `updatePlayer`、`draw`、`aimPoint`… | 宣告在檔案最後，前面的函式靠執行時才存在 |
| `wheel` | 5034 | 投擲物圓盤 | 圓盤函式 | 繪圖、`updatePlayer`、`draw` | |
| `cam` | 5882 | 鏡頭 | `draw`、`drawHome` | `aimPoint`、繪圖 | 邏輯（瞄準點）依賴繪圖算出來的鏡頭位置 |
| `TR`、`LOAD` | 5660、5681 | 轉場、讀取中 | 轉場函式 | `loop`、輸入事件 | |
| `HOME` | 7456 | 藏身處地圖快取 | `enterHideout` | | |
| `saveDir`、`saveQueue` | 655 | 存檔資料夾 | 存檔 | `writeSave` | |
| `VIEW`、`FOV_HALF` | 6365、6527 | 目前視野 | `updateView` | 視野、繪圖 | |
| `FRAME`、`frameDt`、`last` | 5888、8648 | 幀計數 | `draw`、`loop` | 動畫、鏡頭 | |

### 2.2 UI 暫存狀態（中等）

`stashTab`(7908)、`shopTab`(7925)、`facFlash`(7945)、`sleepMin`(8012)、`selectedMap`(8031)、`drag`/`dragEndT`(8372)、`ctxClosedAt`(8280)、`wakeAtBed`(5861)、`equipHTMLCache`(7281)、`padCache`(6963)、`AC`/`noiseBuf`(8531)。
這些只屬於 UI，搬到 UI 模組內部即可。

### 2.3 繪圖快取（低風險）

`PIX`、`PIX_IMG`、`LAMP_SPRITE`、`homeLightCv`、`M.canvas`、`M.rails`、每棟建築的屋頂／二樓 canvas。

### 2.4 常數（無風險）

所有大寫常數（`VW`、`TILE`、`T_*`、`ITEMS`…）。只要不被修改就沒有耦合問題。
**例外**：`WEAPONS` 在 459 行被 `ADS` 修改（加上 `.ads`），`LOOT` 在 509 行被追加金幣、`STATIONS`/`TRADER` 在 7454–7455 被加上 `OX`。搬移時必須保留這些「載入時修改」的順序。

---

## 3. 主要資料流

### 3.1 出擊前 → 出擊 → 回來

```
save.loadout ──(startRaid 4797)──► player.weapons/pack/med/bag  （複製一份新的 weapons 陣列，bag 是同一個陣列物件）
            └─ 立刻把 save.loadout 清空並 writeSave()   ← 中途關網頁 = 裝備遺失（設計如此）
            save.raids++

出擊中：
  killEnemy ──► save.kills++、save.task.prog++（只在記憶體，尚未寫檔）
  addXP     ──► R.xp（只在 R）
  拿取容器  ──► player.bag

finishRaid(ok) 5826：
  ok   ─► 金幣 → save.money；player 的裝備 → save.loadout；save.extracts++；任務進度
  !ok  ─► save.loadout 清空；wakeAtBed = true
  兩者 ─► save.xp += …；writeSave()
```

> 注意：出擊中 `save.kills`、`save.task.prog` 已經改了但還沒寫檔。如果中途關掉網頁，這些進度會遺失；但因為出擊一開始就寫過一次檔，localStorage 裡是「出擊開始時」的版本。**這是目前可接受的行為，但重構時要維持相同語意**（不要不小心在出擊中途寫檔，否則「關網頁＝死亡」會失效，或擊殺數變成會保留）。

### 3.2 藏身處的裝備同步

```
enterHideout 7567：
  player = newPlayer(save.loadout, save.loadout.weapons, ...)
    player.weapons === save.loadout.weapons   （同一個陣列）
    player.bag     === save.loadout.bag       （同一個陣列）
    player.pack / throwSel / med               （值複製 → 必須 syncLoadout 寫回）

任何在藏身處改裝備的地方 → syncLoadout() + writeSave()
  出現在：handleAct 結尾、equipTo、右鍵選單、拆分、finishDrag、換彈、丟投擲物
```

> 風險：新增「第 N 個裝備欄」時，必須同時改 `newPlayer`、`syncLoadout`、`startRaid` 清空的物件、`finishRaid` 寫回的物件、`newSave`、`fixSave`。**目前共 6 個地方**。

### 3.3 介面操作

```
使用者點格子 ─► 面板 click 委派 (8263) ─► handleAct(act, el)
                                         ├─ 改 save / player / R
                                         ├─ beep / toast
                                         ├─ if hideout: syncLoadout + writeSave
                                         └─ refreshPanels() ─► 依 ui 狀態呼叫 render*()
```

### 3.4 每一幀

```
loop
 ├─ save.clock += dt
 ├─ raid:    update(dt) → updatePlayer / updateHatch / updateEnemy* / updateBullets / updateThrows / 搜索 / 撤離
 │           draw()     → （updateSeenBarriers、updateLampSparks）→ 地圖大圖 → 實體 → 屋頂 → 文字 → 黑暗 → 準心
 │           updateHUD()（DOM）
 ├─ hideout: updateHome(dt) → updatePlayer / updateBullets / updateThrows
 │           drawHome() / updateHomeHUD()
 └─ drawIris(dt)
```

---

## 4. UI、遊戲邏輯、資料管理的混合點

| 位置 | 混了什麼 | 影響 |
|---|---|---|
| `handleAct` 8096 | 規則判斷＋改存檔＋音效＋提示＋重畫 | 改一個買賣規則要讀懂整個分派器 |
| `finishRaid` 5826 | 結算規則＋寫存檔＋組結算畫面 HTML | 無法單獨測試結算是否正確 |
| `killEnemy` 5161 | 擊殺規則＋任務進度＋掉落表（寫死）＋粒子＋音效＋提示 | 新增敵人或任務類型都要改這裡 |
| `draw` 6977 | 繪圖＋`updateSeenBarriers`＋`updateLampSparks` | 暫停繪圖會讓遊戲狀態不同；未來想做「不畫面的模擬」會出錯 |
| `damageEnemy` 5129 | 傷害計算＋盾牌規則＋靶場特例＋粒子＋音效 | |
| `startRaid` 4797 | 地圖生成＋敵人生成規則＋存檔寫入＋切畫面＋提示 | |
| `writeSave` 645 | 存檔＋toast | 存檔模組依賴 UI |
| `renderTitle` 734 | 存檔資訊＋HTML | |
| `nearLockedDoor`/`updatePry`/`startPry` 3165 | 遊戲邏輯放在「地圖外觀」區 | 找不到 |
| `upgrade` / `respec` | 檢查錢夠不夠只在 UI 的 `disabled` | 若被其他地方呼叫會變負數 |

---

## 5. 存檔機制分析

### 5.1 現況

- `SAVE_KEY = 'sdc_demo_v1'`（616），存在 localStorage；可選擇資料夾另存 `save.json`；可匯出匯入。
- 存檔內容 = `JSON.stringify(save)`，結構：

```
{ money, raids, extracts, kills, won, clock, xp, savedAt,
  talents: { [天賦 key]: 等級 },
  fac: { gym, med, work },
  task: { idx, prog, ext? },
  stash: [ {id, n, mag?}, ... ],
  loadout: { weapons:[item|null, item|null], pack, throwSel, med, bag:[item|null,...] } }
```

- `fixSave`（629）手動補欄位：`fac`、`task`、`kills`、`fac.bag→fac.gym` 遷移、`xp`、`talents`、`savedAt`、`clock`、`loadout.pack/throwSel/med`。

### 5.2 未來新增功能時容易出錯的地方

| 風險 | 說明 | 例子 |
|---|---|---|
| 沒有資料版本號 | 無法知道存檔是哪一版，遷移只能「看欄位存不存在」 | 欄位改名、改型別時沒辦法判斷 |
| 補欄位靠手寫 | 新增欄位忘了寫進 `fixSave` 就會是 `undefined` | 已經發生：`task.ext`、`won` 沒在 `fixSave` 處理（目前剛好 `undefined` 等於 false 所以沒事） |
| 巢狀物件只補第一層 | `s.fac = s.fac || {...}`：如果新增 `fac.radio`，舊存檔有 `fac` 但沒有 `radio` → `undefined`，`FACILITIES[key].levels[undefined]` 會出錯 | 新增設施 |
| 物品 id 沒有驗證 | 讀到不存在的 `id` 時，`ITEMS[id].type` 會直接拋錯，整個畫面壞掉 | 改名或刪除某個物品 |
| `TASKS` 用陣列索引存進度 | `save.task.idx` 是陣列位置；**在中間插入新任務會讓所有舊存檔的任務進度錯位** | 插入新任務 |
| `MAPS` 用陣列索引 | `TASKS` 的 `map: 1`、`selectedMap`、`R.mapId` 都是索引；插入地圖會錯位 | 插入新地圖 |
| `throwSel` 存物品 id 字串 | 如果投擲物改 id，選擇會失效（目前程式會因找不到而略過，影響小） | |
| `fac.work` 等級決定商店 | `SHOP` 的第 4 欄是工作台等級；改等級上限要同時看存檔 | |
| 天賦用 key | `save.talents` 用名稱當 key，相對安全；但刪掉天賦後，舊點數仍算在 `talentSpent` 內 | 刪除天賦 |
| 兩份存檔比 `savedAt` | 資料夾和瀏覽器各一份，用時間比新舊；如果電腦時間不準可能選錯 | 低機率 |
| 出擊中途不存檔 | 這是「關網頁＝死亡」的設計核心，重構時不可改變 | 不小心在出擊中呼叫 `writeSave` |

> 注意：目前出擊中**確實有兩處**會呼叫 `writeSave`——換彈（4894）與丟投擲物（5065），但兩者都有 `state === 'hideout'` 判斷，只在靶場生效。重構時要保留這個判斷。

---

## 6. 擴充時的接觸點（現在要改幾個地方）

| 想新增 | 目前必須修改的地方 |
|---|---|
| **一把新武器** | `ITEMS`、`WEAPONS`、`ADS`、`KICK`、`SIGHT`、`ICON` 或 `PIX_DRAW`、`GUN_SPR`、`gunLen`（7631）、`muzzleDist`（6024）、`SHOP`／`LOOT`、可能還有 `rollLoot` 的槍械櫃清單、`fire` 裡的特殊規則 |
| **一種新敵人** | `ENEMY`、`MON`（外觀）、`drawMonster`、`killEnemy` 的經驗表＋掉落 if 鏈＋金幣表、`updateEnemy`（如果有新行為）、`startRaid` 生成規則、`MAPS[].enemies`、`genMap` 的守衛／警察局過濾清單、音效 |
| **一張新地圖** | `MAPS`、`genMap`（theme 分支，要在 1,970 行函式內加新分支）、`renderMapCanvas`（依 theme 的畫法）、`startRaid`（營地這類特例）、`TASKS` 的 `map` 索引 |
| **一種新任務類型** | `TASKS`、`killEnemy` 或 `finishRaid`（進度）、`renderCRT`（顯示）、`handleAct('claim')`（領取條件與扣物品）、`junkPlan`（保留任務物品） |
| **一個新容器** | `LOOT`、`CONTAINER_NAME`、`rollLoot` 的數量 if 鏈、`drawContainer` 外觀、`genMap` 放置 |
| **一個新設施** | `FACILITIES`、`newSave`、`fixSave`、`newPlayer`（如果影響角色）、`STATIONS`／`genBasement`（如果有實體設備） |
| **一個新裝備欄** | `newSave`、`fixSave`、`newPlayer`、`syncLoadout`、`startRaid`、`finishRaid`、`equipHTML`、`handleAct`、拖曳 `dropAction` |
