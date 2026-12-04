'use strict';
// ===== 3. 背包與存檔 =====
function makeItem(id, n = 1) {
  const it = { id, n };
  if (ITEMS[id].type === 'weapon') { it.n = 1; it.mag = WEAPONS[id].mag; }  // 武器會記住彈匣裡剩幾發
  return it;
}
const stackMax = id => ITEMS[id].stack || 1;
const itemValue = it => ITEMS[it.id].value * it.n;
// 品質（格子外框顏色）：0 灰、1 藍、2 紫、3 金。道具有指定 q 就用指定的，沒有才照價值自動決定
const rarity = it => {
  const d = ITEMS[it.id];
  if (d.q != null) return d.q;
  if (d.type === 'quest') return 3;
  const v = d.value; return v >= 300 ? 3 : v >= 100 ? 2 : v >= 50 ? 1 : 0;
};
function label(it) {
  let s = ITEMS[it.id].name;
  if (it.n > 1) s += ' ×' + it.n;
  if (ITEMS[it.id].type === 'weapon') s += `（${it.mag}/${WEAPONS[it.id].mag}）`;
  return s;
}
// ---- 背包的格子是「固定位置」：拿走一個道具，那一格就空著（null），後面的不會往前補 ----
// 其他清單（倉庫、容器）還是自動往前排
// 第 6 步：哪個清單是「背包」改看清單本身的標記（角色建立時由 newPlayer 加上），不再偷看全域的 player
// 標記不會存進存檔（JSON 不會存這種隱藏屬性）
const markFixedSlots = list => { Object.defineProperty(list, 'fixedSlots', { value: true, configurable: true }); return list; };
const isBag = list => !!(list && list.fixedSlots);
const used = list => list.reduce((s, it) => s + (it ? 1 : 0), 0);          // 用了幾格
function trimBag(list) { while (list.length && !list[list.length - 1]) list.pop(); }   // 最後面的空格不用記
function bagFree(list, cap) { for (let i = 0; i < cap; i++) if (!list[i]) return i; return -1; }   // 第一個空格（沒有就 -1）
function setSlot(list, j, it) { while (list.length < j) list.push(null); list[j] = it; trimBag(list); }   // 放到第 j 格
function bagPut(list, it) { const j = list.indexOf(null); if (j >= 0) list[j] = it; else list.push(it); }  // 放到第一個空格
function removeAt(list, i) { if (isBag(list)) { list[i] = null; trimBag(list); } else list.splice(i, 1); }  // 拿走第 i 個
// 把物品放進清單：能疊就先疊，疊不下才開新格子（背包：放第一個空格）。放不下的數量會留在 it.n
function addItem(list, it, cap = Infinity) {
  const max = stackMax(it.id), bag = isBag(list);
  if (max > 1) for (const s of list) {
    if (s && s.id === it.id && s.n < max) { const k = Math.min(max - s.n, it.n); s.n += k; it.n -= k; if (it.n <= 0) return true; }
  }
  while (it.n > 0) {
    const k = Math.min(max, it.n);
    if (bag) { const j = bagFree(list, cap); if (j < 0) return false; setSlot(list, j, { ...it, n: k }); }
    else { if (list.length >= cap) return false; list.push({ ...it, n: k }); }
    it.n -= k;
  }
  return true;
}
// 從 from 清單第 i 個移到 to 清單
function moveItem(from, i, to, cap) {
  const it = from[i], copy = { ...it };
  addItem(to, copy, cap);
  if (copy.n <= 0) { removeAt(from, i); return true; }
  const moved = copy.n !== it.n; it.n = copy.n; return moved;
}
const countOf = (list, id) => list.reduce((s, it) => s + (it && it.id === id ? it.n : 0), 0);
function takeFrom(list, id, k) {       // 從清單拿走 k 個 id，回傳實際拿到幾個
  let got = 0;
  for (let i = list.length - 1; i >= 0 && got < k; i--) {
    if (!list[i] || list[i].id !== id) continue;
    const t = Math.min(k - got, list[i].n); list[i].n -= t; got += t;
    if (list[i].n <= 0) removeAt(list, i);
  }
  return got;
}

// 存檔：存在瀏覽器的 localStorage（關掉網頁再開還在）
const SAVE_KEY = 'sdc_demo_v1';       // 瀏覽器裡的存檔名稱（不要改，改了會讀不到舊存檔；存檔「格式」的版本看下面的 SAVE_VERSION）
// ---- 存檔格式版本（第 4 步）----
// 存檔裡的 v 欄位記錄「這份存檔是第幾版格式」。舊存檔沒有 v，當作第 1 版。
// 以後存檔的結構要改（新增欄位、改名、改型別）時：
//   1. SAVE_VERSION 加 1
//   2. 在 MIGRATIONS 最後加一個函式，把「上一版」的存檔改成「這一版」
// 讀檔時會從存檔的版本一路升級到最新版，所以很舊的存檔也讀得進來。
const SAVE_VERSION = 2;
// 第 1 版存檔的任務是用「第幾個」記的；這是當時的任務順序（固定不改，就算以後 TASKS 插入新任務，舊存檔也能對到正確的任務）
const TASK_ORDER_V1 = ['first_hunt', 'supplies', 'clear_dogs', 'parts', 'scout_camp', 'lost_radio', 'call_heli'];
const MIGRATIONS = [
  null,                                                     // （沒有第 0 版）
  // 第 1 版 → 第 2 版：原本 fixSave 補的欄位全部保留；任務改用名稱記錄；補上 task.ext、won
  s => {
    s.fac = s.fac || { gym: 0, med: 0, work: 0 }; s.task = s.task || { idx: 0, prog: 0 }; s.kills = s.kills || 0;
    if (s.fac.gym === undefined) { s.fac.gym = s.fac.bag || 0; delete s.fac.bag; }   // 背包架 → 健身器材
    s.xp = s.xp || 0; s.talents = s.talents || {}; s.savedAt = s.savedAt || 0;
    if (s.clock == null) s.clock = 480;                     // 舊存檔沒有時鐘：從上午 8:00 開始
    if (s.loadout.pack === undefined) s.loadout.pack = makeItem('bp_s');
    if (s.loadout.throwSel === undefined) s.loadout.throwSel = null;
    if (s.loadout.med === undefined) s.loadout.med = null;
    const idx = s.task.idx || 0;
    s.task = { id: idx < TASK_ORDER_V1.length ? TASK_ORDER_V1[idx] : null, prog: s.task.prog || 0, ext: !!s.task.ext };   // null＝全部任務都完成了
    s.won = !!s.won;
  },
];
// 讀檔時發現的問題（例如存檔裡有已經不存在的物品），標題畫面會顯示出來
const saveWarnings = [];
function newSave() {
  return { v: SAVE_VERSION, money: 500, raids: 0, extracts: 0, kills: 0, won: false, clock: 480,   // clock：遊戲時間（一天的第幾分鐘），新存檔從上午 8:00 開始
    xp: 0, talents: {},                 // 經驗值、天賦（每個天賦點了幾級）
    fac: { gym: 0, med: 0, work: 0 },   // 設施等級（0 = Lv1）
    task: { id: TASKS[0].id, prog: 0, ext: false },   // 目前的任務（用任務的 id 記；null＝全部完成）、進度、killExtract 任務是否已撤離
    stash: [makeItem('ammo_p', 60), makeItem('bandage', 2), makeItem('can', 2), makeItem('banana', 2)],
    // 出戰裝備：武器×2、背包、選擇的投擲物、背包裡的東西
    // med：醫療欄（放一整疊醫療品，不佔背包格）
    loadout: { weapons: [makeItem('pistol'), null], pack: makeItem('bp_s'), throwSel: 'grenade', med: makeItem('bandage', 3),
               bag: [makeItem('ammo_p', 48), makeItem('grenade', 2)] } };
}
// 檢查存檔資料對不對：升級到最新版格式、補上缺少的欄位、拿掉已經不存在的物品；不是存檔就回傳 null
// （讀瀏覽器存檔、資料夾的 save.json、匯入存檔都會經過這裡）
function fixSave(s) {
  if (!s || !s.stash || !s.loadout) return null;
  const from = s.v || 1;
  if (from > SAVE_VERSION) saveWarnings.push(`這份存檔是比較新的遊戲版本（第 ${from} 版）存的，有些內容可能讀不到。`);
  for (let v = from; v < SAVE_VERSION; v++) MIGRATIONS[v](s);
  s.v = Math.max(from, SAVE_VERSION);
  // 每次讀檔都補：新增的設施等級從 0 開始（以後 FACILITIES 加新設施，舊存檔不用另外升級）
  s.fac = s.fac || {}; for (const k in FACILITIES) if (s.fac[k] == null) s.fac[k] = 0;
  s.talents = s.talents || {};
  // 第 216 項：停在已經拿掉的任務上 → 改接 REMOVED_TASKS 指定的任務（進度歸零），不會卡住
  if (s.task && REMOVED_TASKS[s.task.id]) s.task = { id: REMOVED_TASKS[s.task.id], prog: 0, ext: false };
  sanitizeItems(s);
  return s;
}
// ---- 出戰裝備（save.loadout）和角色身上的裝備（第 6 步集中在這裡）----
// 裝備欄位：weapons 武器×2、pack 背包、throwSel 選擇的投擲物（物品 id）、med 醫療欄、bag 背包格子
// 新增一個裝備欄時，要改：這裡的 3 個函式、newPlayer（06_raid.js）、newSave，並在 MIGRATIONS 加一條讓舊存檔補上這個欄位
// 空的出戰裝備（出擊時裝備已經「帶出門」；死亡時全部遺失，只記得選過哪種投擲物）
function loadoutEmpty(throwSel = null) { return { weapons: [null, null], pack: null, throwSel, med: null, bag: [] }; }
// 把角色身上的裝備整份變成出戰裝備（成功撤離時）
function loadoutFromPlayer(p) { return { weapons: [p.weapons[0], p.weapons[1]], pack: p.pack, throwSel: p.throwSel, med: p.med, bag: p.bag }; }
// 在藏身處：武器、背包格子和存檔共用同一個陣列（改了就會跟著變）；背包、投擲物、醫療欄是單一個值，改了之後要用這個寫回存檔
function syncLoadout() { save.loadout.pack = player.pack; save.loadout.throwSel = player.throwSel; save.loadout.med = player.med; }
// 拿掉存檔裡「遊戲裡已經沒有」的物品（例如之後改了物品的 id 或刪掉某個物品），避免整個遊戲因為一個物品壞掉
function sanitizeItems(s) {
  const lost = [];
  const ok = it => { if (!it) return true; if (ITEMS[it.id]) return true; lost.push(it.id); return false; };
  s.stash = s.stash.filter(it => it && ok(it));                           // 倉庫：自動往前排
  const L = s.loadout;
  L.bag = (L.bag || []).map(it => (it && ok(it) ? it : null)); trimBag(L.bag);   // 背包：固定格位，壞掉的那格變空格
  L.weapons = [0, 1].map(i => (L.weapons && L.weapons[i] && ok(L.weapons[i]) ? L.weapons[i] : null));
  if (!ok(L.pack)) L.pack = null;
  if (!ok(L.med)) L.med = null;
  if (L.throwSel && !ITEMS[L.throwSel]) L.throwSel = null;
  if (lost.length) saveWarnings.push(`存檔裡有 ${lost.length} 件遊戲裡已經沒有的物品，已經拿掉：${[...new Set(lost)].join('、')}`);
}
// 讀瀏覽器裡的存檔。需要升級格式、或存檔壞掉讀不出來時，先把原本的內容另外存一份備份，出事還救得回來
function loadSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return newSave();
  try {
    const parsed = JSON.parse(raw), from = (parsed && parsed.v) || 1;
    if (from < SAVE_VERSION) backupRaw(`${SAVE_KEY}_backup_v${from}`, raw);
    const s = fixSave(parsed); if (s) return s;
  } catch (e) { console.error('讀取存檔失敗', e); }
  backupRaw(`${SAVE_KEY}_broken`, raw);
  saveWarnings.push(`瀏覽器裡的存檔讀不出來，已經改用新存檔。原本的內容備份在 ${SAVE_KEY}_broken（請告訴開發者）。`);
  return newSave();
}
function backupRaw(key, raw) { try { if (!localStorage.getItem(key)) localStorage.setItem(key, raw); } catch (e) {} }   // 已經有同名備份就不蓋掉（保留最早的那份）
// 任務：用 id 找到目前的任務是第幾個（全部完成＝TASKS.length；找不到＝-1）
const taskIndex = () => save.task.id === null ? TASKS.length : TASKS.findIndex(t => t.id === save.task.id);
const nextTaskId = () => { const i = taskIndex(); return i >= 0 && i + 1 < TASKS.length ? TASKS[i + 1].id : null; };
// 存檔：瀏覽器裡存一份（備份），有選資料夾的話，也寫進資料夾裡的 save.json
function writeSave() {
  save.savedAt = Date.now();                          // 記下存檔時間（兩份存檔比較誰比較新）
  const json = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) {}
  if (saveDir) saveQueue = saveQueue.then(() => writeFolder(json)).catch(() => { if (onSaveFail) onSaveFail(); });
}
// 寫入資料夾失敗時要做什麼（由介面那邊設定成跳提示；存檔本身不直接碰畫面）
let onSaveFail = null;
let save = loadSave();

// ---- 存檔資料夾（Chrome／Edge 的「檔案存取」功能）----
// 網頁不能自己亂寫檔案，所以第一次要玩家自己選資料夾。選好的資料夾「代號」存在瀏覽器的 IndexedDB（瀏覽器內建的小資料庫），下次打開就記得
let saveDir = null, saveQueue = Promise.resolve();
const canFolder = 'showDirectoryPicker' in window;
function idb(mode, val) {                             // 讀／寫 IndexedDB 裡的「存檔資料夾」
  return new Promise((ok, fail) => {
    const rq = indexedDB.open('sdc_demo', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onerror = () => fail(rq.error);
    rq.onsuccess = () => {
      const tx = rq.result.transaction('kv', mode === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore('kv');
      const r = mode === 'get' ? st.get('dir') : st.put(val, 'dir');
      r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
    };
  });
}
async function writeFolder(json) {
  const fh = await saveDir.getFileHandle('save.json', { create: true });
  const w = await fh.createWritable(); await w.write(json); await w.close();
}
async function readFolder() {                         // 讀資料夾裡的 save.json；沒有這個檔案就回傳 null
  try { const fh = await saveDir.getFileHandle('save.json'); return fixSave(JSON.parse(await (await fh.getFile()).text())); }
  catch (e) { return null; }
}
async function askPermission(dir) {                   // 問瀏覽器能不能讀寫這個資料夾（必須是玩家按按鈕的時候問）
  const opt = { mode: 'readwrite' };
  return (await dir.queryPermission(opt)) === 'granted' || (await dir.requestPermission(opt)) === 'granted';
}
// 用資料夾裡的存檔：資料夾和瀏覽器兩份比較，用比較新的那一份，然後兩邊都更新
async function useFolder(dir) {
  if (!(await askPermission(dir))) { renderTitle('沒有拿到資料夾的權限，請再按一次並選「允許」。'); return; }
  saveDir = dir; try { await idb('put', dir); } catch (e) {}
  const fileSave = await readFolder();
  if (fileSave && fileSave.savedAt >= (save.savedAt || 0)) save = fileSave;
  writeSave();
  toast(fileSave ? `已讀取「${dir.name}」資料夾裡的 save.json` : `已在「${dir.name}」資料夾建立 save.json`);
  for (const w of saveWarnings.splice(0)) toast('⚠️ ' + w);
  showScreen('hideout');
}
async function pickFolder() {
  try { await useFolder(await showDirectoryPicker({ id: 'sdc_save', mode: 'readwrite' })); }
  catch (e) { if (e.name !== 'AbortError') renderTitle('選擇資料夾失敗：' + e.message); }
}
async function continueGame() {
  let dir = null; try { dir = await idb('get'); } catch (e) {}
  if (dir) await useFolder(dir); else showScreen('hideout');
}
// 匯出：把存檔下載成 save.json；匯入：讀取一個 save.json
function exportSave() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(save, null, 1)], { type: 'application/json' }));
  a.download = 'save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importSave(file) {
  if (!file) return;
  file.text().then(t => {
    const s = fixSave(JSON.parse(t));
    if (!s) throw new Error('不是這個遊戲的存檔');
    save = s; writeSave(); toast('已匯入存檔'); for (const w of saveWarnings.splice(0)) toast('⚠️ ' + w); showScreen('hideout');
  }).catch(e => renderTitle('匯入失敗：' + e.message));
}
// 重置存檔：先跳出確認視窗，按「確定重置」才真的清掉
// 瀏覽器裡的存檔和資料夾裡的 save.json 都會變成全新的存檔（新存檔的時間比較新，下次讀取不會被舊進度蓋回去）
function askReset() {
  if ($('resetConfirm')) return;
  const d = document.createElement('div'); d.id = 'resetConfirm';
  d.style.cssText = 'position:fixed;inset:0;background:#000b;display:flex;align-items:center;justify-content:center;z-index:100';
  d.innerHTML = `<div style="background:#1c1d22;border:2px solid #a83a3a;padding:18px 22px;max-width:460px;font-size:18px">
      <h2 style="margin:0 0 10px;color:#ff6b6b">確定要重置存檔嗎？</h2>
      <div>所有進度都會消失：金錢、倉庫、裝備、等級、天賦、設施、任務進度。<br><b style="color:#ff9a6b">這個動作無法復原。</b></div>
      <div style="margin-top:16px;display:flex;gap:10px;justify-content:flex-end">
        <button onclick="$('resetConfirm').remove()">取消</button>
        <button onclick="doReset()" style="background:#8a2020;color:#fff;border-color:#c04040">確定重置</button>
      </div></div>`;
  document.body.appendChild(d);
}
function doReset() {
  const d = $('resetConfirm'); if (d) d.remove();
  save = newSave(); writeSave();
  renderTitle('✅ 存檔已重置。按「繼續遊戲」從頭開始。');
}
// 標題畫面（存檔選單）
async function renderTitle(msg = '') {
  let dir = null; if (canFolder) try { dir = await idb('get'); } catch (e) {}
  const info = levelInfo(save.xp);
  const warn = saveWarnings.splice(0);                      // 讀檔時發現的問題（第 4 步）：顯示一次就清掉
  $('titleBox').innerHTML = `<h1 style="margin:0 0 4px">搜打撤 Demo</h1>
    <div class="sub">目前的存檔：💰 $${save.money}　Lv${info.lv}　出擊 ${save.raids} 次${save.savedAt ? '　（' + new Date(save.savedAt).toLocaleString() + '）' : ''}</div>
    ${msg ? `<div style="color:#ff9a6b;margin:8px 0">${msg}</div>` : ''}
    ${warn.map(w => `<div style="color:#ffcf6b;margin:8px 0">⚠️ ${w}</div>`).join('')}
    <div style="margin:14px 0;display:flex;flex-direction:column;gap:8px;align-items:flex-start">
      <button class="big" onclick="continueGame()">▶ 繼續遊戲</button>
      <div class="sub" style="margin:0">${!canFolder ? '這個瀏覽器不能直接寫資料夾（請用 Chrome 或 Edge），存檔只會存在瀏覽器裡，可以用下面的匯出／匯入備份。'
        : dir ? `存檔資料夾：<b>${dir.name}</b>（save.json）${saveDir ? '　✅ 使用中' : '　按「繼續遊戲」時瀏覽器可能會再問一次允許'}`
        : '還沒選存檔資料夾：目前只存在瀏覽器裡。建議選 demo 資料夾，存檔會寫成 save.json。'}</div>
      ${canFolder ? `<button onclick="pickFolder()">📁 ${dir ? '換一個存檔資料夾' : '選擇存檔資料夾'}</button>` : ''}
      <div style="display:flex;gap:8px">
        <button onclick="exportSave()">⬇ 匯出存檔（下載 save.json）</button>
        <button onclick="$('importFile').click()">⬆ 匯入存檔</button>
      </div>
      <button onclick="askReset()" style="margin-top:12px;opacity:.65;color:#ff8a8a;font-size:14px">🗑 重置存檔</button>
    </div>
    <div class="sub">遊戲會自動存檔（出擊結束、買賣、升級、整理倉庫時）。出擊途中關掉網頁＝死亡。</div>`;
}

