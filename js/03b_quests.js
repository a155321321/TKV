'use strict';
// ===== 任務系統（第 5 步整理）=====
// 原本任務的規則散在 4 個地方（打死怪物、撤離結算、CRT 螢幕、領獎按鈕），現在集中在這裡，規則本身沒改。
// 任務的資料在 02_data.js 的 TASKS；存檔裡的進度在 save.task（id 目前任務、prog 進度、ext 是否已撤離）。
// 新增「任務類型」時：在下面 questOnKill／questOnExtract／questCanClaim 各看一下要不要補一段。

// 藏身處的物品數量：倉庫＋背包一起算（交付任務、設施升級用）
const countHome = id => countOf(save.stash, id) + countOf(player.bag, id);
function takeHome(id, n) { const got = takeFrom(save.stash, id, n); if (got < n) takeFrom(player.bag, id, n - got); }

// ===== 第 213 項：藏身處設備、地圖上鎖 =====
// 任務的 unlock 寫了某個 key → 那個任務完成以前，key 是鎖住的。用「任務做到哪裡」來算，所以舊存檔做到後面的，前面的自動開放
const UNLOCK_NAME = { shop: '商人', range: '靶場', lab: '藥水研究台', printer: '3D 列印機', forest: '北方林場' };
const lockTask = key => { const i = TASKS.findIndex(t => (t.unlock || []).includes(key)); return i >= 0 && i >= taskIndex() ? TASKS[i] : null; };
const isOpen = key => !lockTask(key);
const lockMsg = key => { const t = lockTask(key); return t ? `完成任務「${t.name}」後開放` : ''; };

// 第 216 項：目前任務在第幾章、這一章的第幾個 → { name, n（第幾個）, total（這一章幾個任務） }；全部完成時回傳 null
function chapterInfo() {
  const i = taskIndex(); if (i < 0 || i >= TASKS.length) return null;
  const starts = CHAPTERS.map(c => TASKS.findIndex(t => t.id === c.from));
  let c = 0; while (c + 1 < starts.length && starts[c + 1] <= i) c++;
  const end = c + 1 < starts.length ? starts[c + 1] : TASKS.length;
  return { name: CHAPTERS[c].name, n: i - starts[c] + 1, total: end - starts[c] };
}

// 打死一隻怪物時（killEnemy 呼叫）
function questOnKill(e) {
  const tk = curTask();
  // killExtract：累積消滅 n 隻（任何怪物、任何地圖）
  if (tk && tk.type === 'killExtract' && save.task.prog < tk.n) {
    save.task.prog++; toast(save.task.prog >= tk.n ? `任務「${tk.name}」擊殺完成！活著撤離就完成任務` : `任務「${tk.name}」擊殺 ${save.task.prog}/${tk.n}`);
  }
  // kill：消滅指定種類（可以限定地圖：tk.map 填 MAPS 的 id）
  if (tk && tk.type === 'kill' && tk.target === e.type && (tk.map === undefined || tk.map === MAPS[R.mapId].id) && (tk.where === undefined || e.where === tk.where) && save.task.prog < tk.n) {
    save.task.prog++;
    toast(tk.where && save.task.prog >= tk.n ? `💥 倉庫菁英倒下了！回藏身處找浣熊回報` : `任務「${tk.name}」進度 ${save.task.prog}/${tk.n}`);   // 第 222 項
  }
}

// 成功撤離時（finishRaid 呼叫）
function questOnExtract() {
  const tk = curTask(); if (tk && tk.type === 'extract' && save.task.prog < tk.n) save.task.prog++;
  if (tk && (tk.type === 'killExtract' || tk.type === 'repairExtract') && save.task.prog >= tk.n) save.task.ext = true;   // 擊殺／修理數夠了＋成功撤離 → 可以交任務
  if (tk && tk.type === 'visitExtract' && visitedAll(tk)) save.task.ext = true;            // 第 221 項：地方都去過了＋成功撤離
}
// 第 221 項：visitExtract 任務——第 k 個地方去過了沒、是不是全部去過了
const visited = k => !!(save.task.prog & (1 << k));
const visitedAll = tk => tk.places.every((_, k) => visited(k));
// 第 219 項：某個任務做完了沒（用任務做到哪裡來算）
const questDone = id => { const i = TASKS.findIndex(t => t.id === id); return i >= 0 && i < taskIndex(); };
// 第 219 項：「修復路燈」進行中、還沒修夠
const lampQuestOn = () => { const tk = curTask(); return !!tk && tk.type === 'repairExtract' && save.task.prog < tk.n; };

// 目前的任務能不能領獎（CRT 螢幕的按鈕、領獎時都用這個判斷）
function questCanClaim(tk = curTask()) {
  if (!tk) return false;
  if (tk.type === 'wip') return true;                       // 第 218 項：製作中的任務，隨時可以跳過
  if (tk.type === 'deliver') return tk.items.every(([id, n]) => countHome(id) >= n);
  if (tk.type === 'killExtract' || tk.type === 'repairExtract') return save.task.prog >= tk.n && !!save.task.ext;
  if (tk.type === 'visitExtract') return visitedAll(tk) && !!save.task.ext;
  return save.task.prog >= tk.n;
}

// 領獎：扣掉要交付的物品 → 換到下一個任務 → 給獎勵（最後一個任務：通關）
// 回傳剛完成的任務；條件還沒達成就什麼都不做，回傳 null
function questClaim() {
  const tk = curTask();
  if (!questCanClaim(tk)) return null;
  if (tk.type === 'deliver') for (const [id, n] of tk.items) takeHome(id, n);
  save.task.id = nextTaskId(); save.task.prog = 0; save.task.ext = false;
  if (tk.final) { save.won = true; return tk; }
  save.money += tk.reward.money || 0;
  for (const [id, n] of tk.reward.items || []) addItem(save.stash, makeItem(id, n));
  return tk;
}
