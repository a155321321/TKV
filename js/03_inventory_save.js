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
const isBag = list => !!(player && list === player.bag);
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
const SAVE_KEY = 'sdc_demo_v1';
function newSave() {
  return { money: 500, raids: 0, extracts: 0, kills: 0, won: false, clock: 480,   // clock：遊戲時間（一天的第幾分鐘），新存檔從上午 8:00 開始
    xp: 0, talents: {},                 // 經驗值、天賦（每個天賦點了幾級）
    fac: { gym: 0, med: 0, work: 0 },   // 設施等級（0 = Lv1）
    task: { idx: 0, prog: 0 },          // 目前做到第幾個任務、進度
    stash: [makeItem('ammo_p', 60), makeItem('bandage', 2), makeItem('can', 2), makeItem('banana', 2)],
    // 出戰裝備：武器×2、背包、選擇的投擲物、背包裡的東西
    // med：醫療欄（放一整疊醫療品，不佔背包格）
    loadout: { weapons: [makeItem('pistol'), null], pack: makeItem('bp_s'), throwSel: 'grenade', med: makeItem('bandage', 3),
               bag: [makeItem('ammo_p', 48), makeItem('grenade', 2)] } };
}
// 檢查存檔資料對不對，舊存檔沒有的欄位補上預設值；不是存檔就回傳 null
function fixSave(s) {
  if (!s || !s.stash || !s.loadout) return null;
  s.fac = s.fac || { gym: 0, med: 0, work: 0 }; s.task = s.task || { idx: 0, prog: 0 }; s.kills = s.kills || 0;
  if (s.fac.gym === undefined) { s.fac.gym = s.fac.bag || 0; delete s.fac.bag; }   // 背包架 → 健身器材
  s.xp = s.xp || 0; s.talents = s.talents || {}; s.savedAt = s.savedAt || 0;
  if (s.clock == null) s.clock = 480;                       // 舊存檔沒有時鐘：從上午 8:00 開始
  if (s.loadout.pack === undefined) s.loadout.pack = makeItem('bp_s');
  if (s.loadout.throwSel === undefined) s.loadout.throwSel = null;
  if (s.loadout.med === undefined) s.loadout.med = null;
  return s;
}
function loadSave() {
  try { const s = fixSave(JSON.parse(localStorage.getItem(SAVE_KEY))); if (s) return s; } catch (e) {}
  return newSave();
}
// 存檔：瀏覽器裡存一份（備份），有選資料夾的話，也寫進資料夾裡的 save.json
function writeSave() {
  save.savedAt = Date.now();                          // 記下存檔時間（兩份存檔比較誰比較新）
  const json = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) {}
  if (saveDir) saveQueue = saveQueue.then(() => writeFolder(json)).catch(() => toast('⚠️ 寫入 save.json 失敗（存在瀏覽器裡的備份還在）'));
}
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
    save = s; writeSave(); toast('已匯入存檔'); showScreen('hideout');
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
  $('titleBox').innerHTML = `<h1 style="margin:0 0 4px">搜打撤 Demo</h1>
    <div class="sub">目前的存檔：💰 $${save.money}　Lv${info.lv}　出擊 ${save.raids} 次${save.savedAt ? '　（' + new Date(save.savedAt).toLocaleString() + '）' : ''}</div>
    ${msg ? `<div style="color:#ff9a6b;margin:8px 0">${msg}</div>` : ''}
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

