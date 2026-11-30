# FUNCTION_LIST.md — 主要函式與功能清單（依遊戲系統分類）

> 行號以目前 `index.html` 為準。「讀／寫」欄列出函式直接碰到的**全域狀態**，方便看出耦合。
> 縮寫：`save`＝存檔物件、`R`＝這場戰鬥的狀態、`M`＝目前地圖、`player`＝角色、`ui`＝打開中的介面、`FLOOR`＝目前計算用的樓層。

---

## A. 工具函式（`index.html:253–265`）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `$` | 254 | `document.getElementById` 縮寫 | DOM |
| `rnd` / `ri` / `rr` | 255–257 | 隨機整數／範圍整數／範圍小數 | 無（純） |
| `dist` / `clamp` | 258–259 | 距離、夾值 | 無（純） |
| `pickWeighted` | 260 | 依權重抽籤 | 無（純） |

---

## B. 遊戲資料表（`index.html:267–551`）

| 名稱 | 行 | 內容 |
|---|---|---|
| `VW, VH, TILE` | 268 | 畫面 480×270、格子 16px |
| `PACK`、`bagCap()` | 270–271 | 背包格數（`bagCap` 讀 `player`） |
| `ITEMS` | 274 | 所有物品（名稱、種類、價值、堆疊、品質） |
| `ICON`、`PIX_DRAW`、`PIX`、`iconHTML` | 305–400 | 物品圖示（emoji 或程式畫的像素圖） |
| `PACK_SIZE`、`TYPE_NAME` | 401–402 | 顯示用文字 |
| `THROWS` | 404 | 投擲物數值 |
| `TALENTS`、`TALENT_TREES`、`TL()` | 407–420 | 天賦定義；`TL` 讀 `save.talents` |
| `MAX_LV`、`xpNeed`、`levelInfo`、`talentSpent`、`talentPoints` | 422–429 | 等級公式（後兩者讀 `save`） |
| `WEAPONS`、`ADS`、`KICK`、相關常數 | 433–459 | 武器數值、瞄準、後座力；`ADS` 會在 459 行被合併進 `WEAPONS[k].ads` |
| `ENEMY`、`SHIELD_HALF`、`BURN_*` | 464–479 | 敵人數值 |
| `LOOT`、`CONTAINER_NAME` | 482–512 | 容器掉落表（509 行用迴圈追加金幣） |
| `MAPS` | 515 | 地圖清單（第 3 張 locked） |
| `SHOP` | 525 | 商品 [物品, 數量, 價格, 工作台等級] |
| `FACILITIES` | 530 | 設施升級需求 |
| `TASKS`、`curTask()` | 541–551 | 任務鏈；`curTask` 讀 `save.task` |

**其他地方的資料表**（不在第 2 區，但也是資料）：
`STAIR_WALL_COL`(2914)、`CAR_COL`/`BUS_COL`/`TRUCK_COL`/`BOX_COL`(3259–3297)、`CANOPY_COL`(3872)、`DECO_COL`(3904)、`DECO_FURN`(3949)、`LOW_FURN`(5372)、`RARITY_COL`(5431)、`MON`(5937)、`ANIMAL`(5994)、`GUN_SPR`(6001)、`LOOK`(6116)、`OPEN_SIDE`(6198)、`FALLEN_COL`(6229)、`PERIODS`(6306)、`SIGHT`(6524)、`FACADE_LOOK`(6645)、`STATIONS`(7443)、`SELL_RATE`(7842)、`STASH_TABS`/`SHOP_TABS`(7907/7924)、`TYPE_ORDER`(8359)。

---

## C. 物品／背包／倉庫（`index.html:553–613`、8051–8095、8250、8281–8370）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `makeItem` | 554 | 建立物品（武器帶彈匣） | `ITEMS`、`WEAPONS` |
| `stackMax`、`itemValue`、`rarity`、`label` | 559–572 | 物品屬性查詢 | `ITEMS`、`WEAPONS` |
| `isBag` | 576 | 判斷清單是不是玩家背包 | **`player`** |
| `used`、`trimBag`、`bagFree`、`setSlot`、`bagPut` | 577–581 | 固定格位背包操作 | 無 |
| `removeAt` | 582 | 拿走第 i 格（背包留 null、其他清單往前補） | 透過 `isBag` 讀 `player` |
| `addItem` | 584 | 放入清單（先疊再開新格） | 透過 `isBag` 讀 `player` |
| `moveItem` | 598 | 從 A 清單移到 B 清單 | 同上 |
| `countOf`、`takeFrom` | 604–605 | 計數、扣除 | 同上 |
| `junkPlan`、`removeEmpty` | 8051–8063 | 一鍵賣垃圾的計算 | `player`、`save`、`TASKS` |
| `stackToMed`、`equipMed`、`equipPack`、`overflowAt` | 8065–8095 | 醫療欄、背包裝備 | `player` |
| `equipTo` | 8250 | 把武器裝到指定欄位 | `player`、`state`、`save` |
| `cellItem`、`openCtx`、`closeCtx` | 8281–8320 | 道具右鍵選單 | `player`、`ui`、`save`、`state` |
| `unloadAmmo`、`openSplit` | 8321–8355 | 退子彈、拆分 | `player`、`save` |
| `sortList` | 8360 | 整理（同種合併、依種類與價值排序） | `ITEMS` |
| `fakeEl`、`dropAction`、`finishDrag`、`cancelDrag` | 8373–8455 | 滑鼠拖曳移動道具 | `player`、`save`、`ui`、`state` |

> 備註：背包操作「本身」是純邏輯，但 `isBag()` 偷看全域 `player` 來決定行為（背包要留空格），這是一個隱性耦合。

---

## D. 存檔（`index.html:615–753`）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `newSave` | 617 | 新存檔預設值 | `makeItem` |
| `fixSave` | 629 | 補舊存檔缺少的欄位（手寫） | — |
| `loadSave` | 640 | 從 localStorage 讀 | `SAVE_KEY` |
| `writeSave` | 645 | 寫 localStorage＋資料夾 save.json | **`save`、`saveDir`、`saveQueue`**、`toast` |
| `idb` | 657 | IndexedDB 存資料夾代號 | — |
| `writeFolder`、`readFolder`、`askPermission` | 669–680 | File System Access API | `saveDir` |
| `useFolder`、`pickFolder`、`continueGame` | 682–698 | 選資料夾、比較新舊存檔 | `save`、`showScreen`、`renderTitle`、`toast` |
| `exportSave`、`importSave` | 700–712 | 下載／上傳 save.json | `save`、`showScreen` |
| `askReset`、`doReset` | 715–732 | 重置確認 | `save` |
| `renderTitle` | 734 | 標題畫面（存檔選單）HTML | `save`、`saveDir`、`levelInfo`、DOM |
| `syncLoadout` | 7603 | 藏身處時把 pack/throwSel/med 寫回 `save.loadout` | `save`、`player` |

`writeSave()` 被呼叫的位置（共 18 處）：645 內部、687、710、730、`startRaid`(4809)、換彈(4894)、丟投擲物(5065)、`finishRaid`(5844)、`handleAct` 多處(8219–8244)、`equipTo`(8259)、右鍵選單(8298)、拆分(8350)、`finishDrag`(8448)、`cheatMoney`(8504)。

---

## E. 地圖產生（`index.html:755–2813`）

| 函式 | 行 | 作用 |
|---|---|---|
| `T_*` 常數、`solidMove`、`solidSight`、`isBarrier` | 757–768 | 格子種類與碰撞／視線規則 |
| `carvePath` | 769 | Dijkstra 找路，必要時砍樹／拆拒馬，保證走得到 |
| `RW`、`ROAD_PX/PY`、`ORGANIC`、`isRoadCol/Row` | 818–821 | 小鎮道路參數、新舊生成切換 |
| **`genMap(mapId)`** | 822–2793 | **約 1,970 行**：產生整張地圖，回傳 `M` |
| `rollLoot` | 2794 | 依掉落表產生容器內容 |

`genMap` 內部的巢狀函式（共用 `t/zone/furn/buildings/containers/...` 區域變數）：

| 巢狀函式 | 行 | 行數 | 作用 |
|---|---|---|---|
| `building` | 861 | 26 | 蓋一棟建築（牆、地板、門） |
| `addContainer` | 887 | 6 | 放容器（立即呼叫 `rollLoot`） |
| `placeRiot`、`guard` | 893–912 | 20 | 放晶盾獸＋軍用箱、固定守衛 |
| `makePark`、`parkGates` | 913–1019 | 107 | 公園、公園入口 |
| `makeMarket`、`makeOffice`、`officeWing` | 1020–1094 | 75 | 超市、辦公室 |
| `makeWarehouse` | 1095 | 108 | 廢棄倉庫 |
| `organicTown` | 1203 | 290 | 新小鎮生成（主幹道、大型建築、支線、環、民房） |
| `makePolice` | 1493 | 54 | 警察局 |
| `furnishCabin`、`makeGasStation`、`makeParkingLot`、`makeConstruction` | 1547–1593 | 47 | 小木屋、加油站、停車場、工地 |
| `makeGarden`、`makeLot` | 1594–1692 | 99 | 菜園、空地 |
| `furnishHouse` | 1693 | ~28 | 民房家具 |
| （主流程） | 1720–2538 | ~820 | 舊方格小鎮／新小鎮／林場分支 → 容器 → 出生點 → 檢查站 → 撤離點 → 封鎖線 → 車輛 → 樹 → 可達性 → 地下室出口 → 補給箱 → 守衛過濾 → 窗戶 |
| `reachIn`、`wellOK` | 2539–2658 | 120 | 放樓梯間前後的可達性檢查 |
| `makeBasement` | 2659 | — | 警察局地下室 |
| （收尾） | ~2700–2793 | — | 樹冠清單、最後的可達性檢查、組裝並回傳 `M`、呼叫 `renderMapCanvas` |

---

## F. 地圖外觀（靜態圖與每幀疊加）（`index.html:2814–4688`）

| 函式 | 行 | 作用 |
|---|---|---|
| `drawHatch`、`updateHatch`、`drawHatchDoors` | 2814–2878 | 地下室出口與門的動畫（`updateHatch` 是邏輯） |
| `drawStairTile`、`drawStairWall`、`drawRails` | 2879–2997 | 樓梯、扶手 |
| `clockStopped`、`drawClockFace`、`drawClocks` | 2963–2987 | 牆上時鐘 |
| `wallTile`、`winTile`、`makeUpperCanvas`、`floorOver`、`makeBasementCanvas` | 2998–3163 | 牆、窗、二樓、地下室的預先繪製 |
| `drawBunk`、`drawBShelf` | 3082–3092 | 高家具 |
| `nearLockedDoor`、`updatePry`、`startPry` | 3165–3196 | **撬牢門（是遊戲邏輯，卻放在地圖外觀區）** |
| `naturalGround`、`carSprite`、`boxSprite`、`bigSprite` | 3197–3394 | 地面、車、箱、大車圖 |
| `drawLamp*`、`lampSprite` | 3395–3456、3966 | 路燈 |
| `archRect`、`drawParkArches` | 3416–3446 | 公園拱門名牌 |
| `vehBottom`、`vehRect`、`vehiclesSorted`、`rectHit`、`drawCarsOver`、`drawPoliceLights` | 3457–3492 | 車輛前後順序、警示燈 |
| `drawFurnOver`、`drawBoxesFront` | 3493–3511 | 角色前方的遮擋 |
| `drawParkingLot`、`roundRoadTiles`、`organicRoadMarks`、`roundCorners`、`tireTracks`、`concreteWear`、`roadWear` | 3512–3857 | 路面、標線、破損 |
| `drawFountainSpray`、`canopyImg`、`drawCanopies`、`drawDeco` | 3858–3951 | 噴泉、樹冠、雜草 |
| `outlineLayer` | 3952 | 像素描邊 |
| **`renderMapCanvas(M)`** | 3972–4688 | **約 720 行**：把整張地圖畫成一張大 canvas（存在 `M.canvas`） |

---

## G. 碰撞、樓層、移動（`index.html:4689–4774`、5461–5518）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `state`、`R`、`M`、`player`、`ui`、`FLOOR` | 4690–4697 | **核心全域狀態宣告** | — |
| `inPoliceArea` | 4698 | 是否在警察局範圍 | `M` |
| `tileAt`、`tileT` | 4699–4708 | 查格子（依 `FLOOR` 回傳二樓／地下室） | **`M`、`FLOOR`** |
| `sameFloor`、`inFootprint` | 4709–4710 | 樓層比較 | — |
| `hitsWall` | 4712 | 方塊碰撞 | 透過 `tileAt` |
| `rails`、`railHit`、`railCross` | 4716–4739 | 樓梯扶手碰撞（`railCross` 未被使用） | `M`、`FLOOR` |
| `moveEnt`、`cornerSlide` | 4740–4758 | 實體移動＋轉角滑動 | `M`、`FLOOR` |
| `los` | 4759 | 視線檢查 | 透過 `tileAt` |
| `findOpen` | 4764 | 找空地 | `M` |
| `floorContainers`、`allWells`、`wellOf`、`nearFloor`、`stairSwitch`、`stairPath` | 5461–5499 | 樓梯與樓層切換 | `M`、`player` |
| `nearestContainer`、`nearestExtract`、`nearHatch`、`hatchAsk` | 5500–5518 | 互動目標 | `M`、`R`、`player`、DOM |

---

## H. 玩家與戰鬥（`index.html:4775–5130`）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `makeEnemy` | 4775 | 建立敵人物件 | `ENEMY` |
| `newPlayer` | 4784 | 建立角色（出擊、藏身處共用） | `save`（設施、天賦） |
| `startRaid` | 4797 | 產生地圖、角色、敵人，清空 `save.loadout`，存檔 | **`M`、`R`、`player`、`save`、`FLOOR`、`ui`** |
| `curW` | 4839 | 目前武器 | `player` |
| `updatePlayer` | 4841 | 移動、耐力、瞄準、治療、換彈、開火、翻滾 | `player`、`keys`、`mouse`、`ui`、`wheel`、`state`、`R`、`save` |
| `aimPoint`、`critTarget`、`kickCrosshair` | 4927–4944 | 準心與後座力 | `player`、`mouse`、`cam`、`R` |
| `fire` | 4945 | 射擊（產生子彈） | `player`、`R`、音效 |
| `startReload`、`reloadCap`、`reloadTime`、`currentSpread`、`canShoot` | 4976–5000 | 換彈、散布 | `player`、`R.free`、`state`、`TL` |
| `refillMed`、`cancelHeal`、`startHeal`、`healFrom` | 5001–5115 | 治療 | `player`、`state`、`toast` |
| `startRoll` | 5011 | 翻滾 | `player` |
| `throwItem` | 5022 | 丟投擲物 | `player`、`R`、`mouse` |
| `wheelOptions`、`wheelKeyDown/Up`、`wheelCancel`、`updateWheel`、`drawWheel` | 5035–5094 | 投擲物圓盤 | `wheel`、`player`、`mouse` |
| `addXP` | 5095 | 這場累積經驗（結束時才寫入存檔） | `R` |
| `switchWeapon` | 5116 | 切槍 | `player` |
| `damagePlayer` | 5121 | 玩家受傷 | `player`、`R`、`state` → `endRaid` |
| `damageEnemy` | 5129 | 敵人受傷（盾牌、靶場靶） | `R`、`player`、`MON` |
| `killEnemy` | 5161 | 擊殺：經驗、**任務進度（直接改 `save.task`）**、掉落殘骸 | **`R`、`save`、`M`**、`toast` |

---

## I. 敵人 AI（`index.html:5204–5382`）

| 函式 | 行 | 作用 |
|---|---|---|
| `pickPatrol` | 5204 | 選巡邏點 |
| `stepToward` | 5212 | 朝目標走一步 |
| `updateEnemy` | 5222 | 主 AI：巡邏 → 發現 → 追擊／射擊 → 跟丟；走樓梯追人 |
| `updateLunge` | 5288 | 跳跳凝膠（dog）撲咬 |
| `updateRiot` | 5310 | 晶盾獸噴腐蝕黏液 |
| `enemyShoot` | 5349 | 射擊型敵人開火 |

全部直接讀 `player`、`R`、改 `FLOOR`；行為分支靠 `T.melee`、`T.flame`、`T.wind` 等**資料旗標**（這點設計得不錯）。

---

## J. 子彈、投擲物、掉落物（`index.html:5373–5460`、5596–5662）

| 函式 | 行 | 作用 |
|---|---|---|
| `blocksShot` | 5373 | 子彈是否被擋 |
| `updateBullets` | 5383 | 子彈移動與命中 |
| `nearestDrop`、`pickUpDrop`、`drawDrops`、`drawDrop` | 5432–5460 | 地上道具 |
| `updateThrows` | 5596 | 投擲物飛行、爆炸、閃光、香蕉皮 |

---

## K. 出擊流程、轉場、結算（`index.html:5519–5878`）

| 函式 | 行 | 作用 | 全域依賴 |
|---|---|---|---|
| `update` | 5519 | 出擊中每幀更新（玩家、敵人、子彈、粒子、搜索、撤離） | 幾乎全部 |
| `extractTime` | 5593 | 撤離所需時間（天賦） | `TL` |
| `ease`、`irisClose/Open/Swap`、`irisRadius`、`drawIris` | 5663–5748 | 轉場 | `TR` |
| `startLoading`、`drawLoading` | 5683–5722 | 讀取畫面（之後呼叫 `startRaid`） | `LOAD` |
| `endRaid` | 5749 | 結束出擊（死亡先播倒地） | `R`、`player`、`ui` |
| `updateDown`、`drawDowned`、`drawDownFx` | 5765–5825 | 倒地動畫 | `R`、`player` |
| `finishRaid` | 5826 | **結算：金幣入帳、裝備寫回、任務進度、經驗、寫檔、組結算 HTML** | `save`、`R`、`player`、DOM |
| `backToHideout`、`wakeAtBed` | 5861–5869 | 回藏身處（死亡在床邊醒） | `state`、`player` |
| `showVictory` | 5870 | 通關畫面 | `save`、DOM |

---

## L. 繪圖（`index.html:5879–7436`）

| 函式 | 行 | 作用 |
|---|---|---|
| `cv`、`ctx`、`cam`、`FRAME`、`anim`、`animStep` | 5880–5901 | 畫布、鏡頭、動畫計時 |
| `drawHuman`、`drawDog` | 5902、6129 | **疑似沒被呼叫**（舊的角色畫法） |
| `MON`、`monTop`、`drawMonster` | 5937–5991 | 怪物外觀 |
| `ANIMAL`、`drawAnimal` | 5994、6059 | 主角（狐狸）、商人（浣熊） |
| `GUN_SPR`、`muzzleDist`、`gunCanvas`、`drawGun` | 6001–6058 | 手上的槍 |
| `drawShield` | 6120 | 晶盾 |
| `BP`、`OPEN_SIDE`、`drawFallen`、`drawContainer` | 6153–6296 | 容器外觀 |
| `clockH`、`periodAt`、`clockText`、`nightK`、`midnightK`、`duskK`、`dawnK` | 6305–6313 | 日夜時間計算（讀 `save.clock`） |
| `lampBroken`、`lampLevel`、`updateLampSparks`、`drawLampBulbs` | 6315–6364 | 路燈亮度與火花 |
| `castRay`、`visionPoly`、`drawFog`、`updateView`、`inCone`、`inFront` | 6370–6547 | 視野、黑暗層 |
| `shade`、`facadeH`、`makeRoof`、`roofDamage`、`drawFacade`、`gableRoof`、`signRect`、`metalRoof`、`flatRoof`、`polyPath`、`buildRoof`、`drawRoofs` | 6548–6962 | 外牆、屋頂、屋頂淡出 |
| `uiPad` | 6964 | 鏡頭避開 UI 的邊距 |
| **`draw`** | 6977 | **出擊主繪圖**（約 105 行，依序呼叫數十個繪圖函式；**裡面也呼叫 `updateSeenBarriers`、`updateLampSparks` 兩個會改狀態的函式**） |
| `labelLayer`、`labelText`、`drawLabels` | 7084–7110 | 招牌文字層 |
| `drawExtractSmoke` | 7114 | 撤離點信號煙 |
| `enemyVisible`、`underLamp`、`drawEnemy`、`inFrontOfRoof`、`drawThrowables`、`drawPlayer`、`drawCrosshair`、`drawFx` | 7134–7281 | 實體與特效 |
| `updateEquipBar`、`updateHUD` | 7282–7332 | HUD（DOM） |
| `mapBase`、`mapArrow`、`drawMapWin` | 7333–7416 | M 地圖 |
| `updateSeenBarriers` | 7417 | 記錄看過的封鎖線（**邏輯，在 draw 裡被呼叫**） |

---

## M. 藏身處（`index.html:7437–7731`）

| 函式 | 行 | 作用 |
|---|---|---|
| `OX`、`STATIONS`、`TRADER`、`BED_WAKE`、`HOME` | 7442–7456 | 設備位置 |
| `genBasement`、`renderBasement` | 7458–7566 | 藏身處地圖（只產生一次） |
| `enterHideout` | 7567 | 進藏身處：`player` 直接共用 `save.loadout` 的陣列；建立靶場用的假 `R` |
| `makeTarget`、`inRange`、`drawTarget`、`rangeDPS` | 7580–7602 | 靶場 |
| `syncLoadout` | 7603 | 回寫 pack/throwSel/med |
| `nearestStation`、`updateHome` | 7604–7630 | 互動、每幀更新（靶場子彈還原） |
| `gunLen`、`glow`、`drawHome`、`hiLayer`、`homeLightCv` | 7631–7712 | 藏身處繪圖 |
| `updateHomeHUD` | 7713 | 藏身處 HUD |

---

## N. 介面（`index.html:7732–8529`）

| 函式 | 行 | 作用 |
|---|---|---|
| `showScreen` | 7733 | 切換畫面（同時改 `state`，進藏身處時呼叫 `enterHideout`） |
| `toast`、`show`、`anyUI`、`closeWindows`、`refreshPanels` | 7748–7775 | 共用 UI 工具；`refreshPanels` 依 `ui` 決定重畫哪個面板 |
| `weaponStats`、`weaponBars`、`tipText`、`cellHTML`、`equipHTML` | 7779–7842 | 格子與說明 |
| `sellValue` | 7843 | 賣價（`SELL_RATE`＋天賦） |
| `renderRight` | 7846 | 右側：裝備＋背包 |
| `openLoot`、`lootTakeNext`、`renderLootPanel` | 7881–7906 | 野外容器 |
| `renderStash`、`renderShop` | 7909–7941 | 倉庫、商店 |
| `countHome`、`takeHome`、`renderPrinter` | 7942–7968 | 設施升級 |
| `renderCRT` | 7969 | 任務 |
| `respecCost`、`renderTalents` | 7995–8010 | 天賦 |
| `renderSleep` | 8013 | 睡覺 |
| `renderExit` | 8032 | 出發前選地圖 |
| **`handleAct`** | 8096 | **所有面板按鈕／格子的統一處理（約 150 行，約 35 種動作）** |
| `bagOnly` | 8248 | 是否只開背包 |
| 面板 click／contextmenu 監聽 | 8262–8278 | 事件委派到 `handleAct`、`equipTo`、`openCtx` |
| `cheatMoney`、`CHEAT` | 8501–8508 | 金手指 |
| `openStation`、`homeKey` | 8511–8529 | 藏身處互動、按鍵 |

`handleAct` 處理的動作（依區域）：
- 野外：`take`、`put`、`drop`、`use`
- 裝備：`unequip`、`equip`、`equipMed`、`selThrow`、`unthrow`、`sortBag`
- 倉庫：`withdraw`、`store`、`storeAll`、`unequipStash`、`sortStash`、`stashTab`
- 商店：`buy`、`sell`、`sellJunk`、`shopTab`
- 設施／任務／天賦：`upgrade`、`claim`、`talent`、`respec`
- 睡覺：`sleepMinus`、`sleepPlus`、`sleepTo`、`sleepGo`
- 出口：`map`、`go`、`cancel`、`reset`

---

## O. 音效（`index.html:8530–8580`）

| 函式 | 行 | 作用 |
|---|---|---|
| `audio` | 8532 | 建立 AudioContext（需使用者操作後） |
| `sfxShot`、`sfxBark`、`sfxGrowl` | 8540–8574 | 槍聲、怪物聲 |
| `spatial` | 8546 | 左右聲道定位（讀 `player`） |
| `beep` | 8575 | 通用音效（全檔約 50 處呼叫） |

---

## P. 輸入與主迴圈（`index.html:8582–8671`）

| 名稱 | 行 | 作用 |
|---|---|---|
| `keys`、`mouse` | 8583 | 輸入狀態（全域） |
| keydown／keyup／blur／mousemove／mousedown／mouseup／contextmenu | 8584–8639 | 出擊中的按鍵（藏身處轉給 `homeKey`） |
| `resize` | 8641 | 整數倍縮放 |
| `loop` | 8649 | 主迴圈、時鐘、狀態分派 |
| `showScreen('title')`、`requestAnimationFrame(loop)` | 8669–8670 | 程式進入點 |

另外有一組拖曳／提示用的 document 事件在 8455–8497，右鍵選單的事件在 8356–8357。
