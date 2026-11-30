'use strict';
/* =====================================================================
   搜打撤 Demo
   整個遊戲寫在這一個檔案裡，分成幾個區塊：
   1. 工具函式      2. 遊戲資料（物品、武器、敵人、地圖）
   3. 背包與存檔    4. 地圖產生    5. 出擊（戰鬥）的邏輯
   6. 畫圖          7. 介面（藏身處、搜索、背包）    8. 主迴圈
   ===================================================================== */

// ===== 1. 工具函式 =====
const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);            // 0 ~ n-1 的隨機整數
const ri = (a, b) => a + rnd(b - a + 1);                    // a ~ b 的隨機整數
const rr = (a, b) => a + Math.random() * (b - a);           // a ~ b 的隨機小數
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);    // 兩點距離
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pickWeighted(list) {          // 依照「權重」抽籤，權重越高越容易抽到
  let tot = 0; for (const e of list) tot += e[1];
  let r = Math.random() * tot;
  for (const e of list) { r -= e[1]; if (r <= 0) return e; }
  return list[list.length - 1];
}

