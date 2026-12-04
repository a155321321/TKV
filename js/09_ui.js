'use strict';
// ===== 8. 介面（格子、左右面板、中央視窗） =====
function showScreen(name) {
  state = name;
  $('stage').classList.toggle('hidden', name === 'result' || name === 'title');
  $('result').classList.toggle('hidden', name !== 'result');
  $('title').classList.toggle('hidden', name !== 'title');
  if (name === 'title') { renderTitle(); return; }   // 標題畫面（存檔選單）
  $('raidHud').classList.toggle('hidden', name !== 'raid');
  $('homeHud').classList.toggle('hidden', name !== 'hideout');
  $('fog').classList.toggle('hidden', name !== 'raid' && name !== 'hideout');   // 出擊：黑暗＋準心；藏身處：只畫準心、投擲物圓盤（高解析度）
  if (name === 'hideout') hiLayer();                         // 先清掉出擊時留下的黑暗
  cv.style.cursor = name === 'raid' ? 'none' : 'default';
  $('hurt').style.opacity = 0; $('burnFx').style.opacity = 0;   // 清掉受傷的紅色、著火的橘色畫面
  closeWindows();
  if (name === 'hideout') enterHideout();
}
onSaveFail = () => toast('⚠️ 寫入 save.json 失敗（存在瀏覽器裡的備份還在）');   // 存檔寫入資料夾失敗時跳提示（第 4 步：從 writeSave 搬過來）
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  $('toasts').appendChild(d); setTimeout(() => d.remove(), 3000);
}
const show = id => $(id).classList.remove('hidden');
const anyUI = () => !!(ui.loot || ui.bag || ui.map || ui.panel || ui.view);
function closeWindows() {
  if (typeof closeCtx === 'function') closeCtx();            // 右鍵選單、拆分視窗也一起關
  ui.loot = null; ui.bag = false; ui.map = false; ui.panel = null; ui.view = false; ui.npcSay = null; wheelCancel();
  if (typeof cancelDrag === 'function') cancelDrag();   // 關閉介面時，拖到一半的道具也取消
  for (const id of ['leftPanel', 'rightPanel', 'centerWin', 'mapWin', 'tip']) $(id).classList.add('hidden');
  $('toasts').style.visibility = '';                         // 第 187 項：關掉地圖，提示文字恢復
  $('leftPanel').classList.remove('small'); $('centerWin').classList.remove('crt');
}
// 依照目前打開的東西，重新畫面板
function refreshPanels() {
  $('tip').classList.add('hidden');
  if (ui.loot) { renderLootPanel(); renderRight('loot'); }
  else if (ui.bag || ui.view) renderRight('bag');
  else if (ui.panel === 'stash') { renderStash(); renderRight('stash'); }
  else if (ui.panel === 'shop') { renderShop(); renderRight('shop'); }
  else if (ui.panel === 'printer') { renderPrinter(); renderRight('view'); }
  else if (ui.panel === 'crt') renderCRT();
  else if (ui.panel === 'exit') renderExit();
  else if (ui.panel === 'lab') renderTalents();             // 天賦：在藥水研究台
  else if (ui.panel === 'bed') renderSleep();               // 床：睡覺
  else if (ui.panel === 'npc') renderNpc();                 // 第 214 項：和浣熊說話
}

// --- 格子 ---
// 滑鼠移上去時顯示的說明文字（用 | 分行）
// 武器素質（天賦「快速換彈」「穩定射擊」的加成也算進去）
function weaponStats(id) {
  const W = WEAPONS[id], aimK = 1 - TL('aim') * .08;
  const reload = W.single ? reloadTime(W) * W.mag : reloadTime(W);                 // 霰彈槍：裝滿 6 發的時間
  return { shot: W.dmg * W.pellets, rps: 1 / W.rate, dps: W.dmg * W.pellets / W.rate, reload,
           spread: W.spread * aimK, range: W.speed * W.life, ads: W.ads.time };
}
// 長條圖：和所有武器比（最好的那把＝滿格）
function weaponBars(id) {
  const all = Object.keys(WEAPONS).map(weaponStats), s = weaponStats(id);
  const max = k => Math.max(...all.map(x => x[k])), min = k => Math.min(...all.map(x => x[k]));
  const handle = x => (min('reload') / x.reload + min('ads') / x.ads) / 2;          // 操控＝換彈快不快＋瞄準縮準心快不快
  const rows = [['傷害', s.shot / max('shot')], ['射速', s.rps / max('rps')], ['準度', min('spread') / s.spread],
                ['射程', s.range / max('range')], ['操控', handle(s) / Math.max(...all.map(handle))]];
  return rows.map(([name, k]) => `<span style='display:inline-block;width:42px'>${name}</span>`
    + `<span style='display:inline-block;width:150px;height:9px;background:#2a2c33;vertical-align:middle'>`
    + `<span style='display:block;height:100%;width:${Math.round(k * 100)}%;background:#d8b84a'></span></span>`);
}
function tipText(it, extra) {
  const d = ITEMS[it.id], L = [`<b>${label(it)}</b>`, TYPE_NAME[d.type]];
  if (d.type === 'weapon') {
    const W = WEAPONS[it.id], s = weaponStats(it.id);
    L[1] += `・${W.auto ? '全自動' : '半自動'}・使用${ITEMS[W.ammo].name}`;
    L.push(`傷害 ${W.dmg}${W.pellets > 1 ? '×' + W.pellets : ''}　射速 ${s.rps.toFixed(1)} 發/秒　DPS ${Math.round(s.dps)}`,
           `彈匣 ${it.mag}/${W.mag}`,
           W.single ? `換彈 每發 ${reloadTime(W).toFixed(2)} 秒（裝滿 ${s.reload.toFixed(1)} 秒）` : `換彈 ${s.reload.toFixed(1)} 秒`,
           ...weaponBars(it.id));
  }
  if (d.type === 'med') L.push(`回復 ${d.heal} HP`);
  if (d.type === 'pack') L.push(`背包格數 +${PACK[it.id]}`);
  if (d.type === 'throw' || d.type === 'tool') L.push(d.desc);
  L.push(stackMax(it.id) === Infinity ? '堆疊無上限' : stackMax(it.id) > 1 ? `堆疊上限 ${stackMax(it.id)}` : '不可堆疊');
  if (d.type === 'money') L.push(`＝ $${it.n}　（成功撤離回到藏身處時，自動存進錢包）`);
  else if (d.type !== 'quest') L.push(`價值 $${itemValue(it)}　賣價 $${sellValue(it)}`);
  if (extra) L.push(extra);
  return L.join('|');
}
// 畫一格。o.act 左鍵動作、o.ract 右鍵動作、o.i 第幾個、o.tag 格子底部的小字、o.tip 額外說明
function cellHTML(it, o = {}) {
  // o.src：這格屬於哪裡（bag 背包、eq 裝備欄、stash 倉庫、loot 容器、shop 商店）→ 拖曳用；o.slot：裝備欄的哪一格
  const drag = `${o.src ? `data-src="${o.src}"` : ''} ${o.slot ? `data-slot="${o.slot}"` : ''}`;
  const data = `${o.act ? `data-act="${o.act}"` : ''} ${o.ract ? `data-ract="${o.ract}"` : ''} ${o.i !== undefined ? `data-i="${o.i}"` : ''} ${drag}`;
  const tag = o.tag ? `<span class="tag">${o.tag}</span>` : '';
  if (!it) return `<div class="cell empty" ${o.i !== undefined ? `data-i="${o.i}"` : ''} ${drag}>${tag}</div>`;
  const d = ITEMS[it.id];
  const fmtN = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : n;   // 數字很大時顯示 1.2k
  const ct = (it.n > 1 || it.n === 0) ? `<span class="ct">${fmtN(it.n)}</span>` : d.type === 'weapon' ? `<span class="ct">${it.mag}</span>` : '';
  return `<div class="cell c${rarity(it)} ${o.act || o.ract ? 'click' : ''} ${o.sel ? 'sel' : ''}" ${data} data-tip="${tipText(it, o.tip)}">`
       + `<span class="ic">${iconHTML(it.id)}</span><span class="nm">${d.name}</span>${ct}${tag}`
       + (PACK_SIZE[it.id] ? `<span class="sz">${PACK_SIZE[it.id]}</span>` : '') + `</div>`;   // 背包：角落標 S／M／L
}
// 裝備欄：武器×2、背包、投擲物
function equipHTML(mode) {
  const p = player, home = state === 'hideout';
  const un = mode === 'stash' ? 'unequipStash' : mode === 'bag' ? 'unequip' : null;   // 點裝備欄 = 卸下
  const tipUn = un ? (mode === 'stash' ? '左鍵：放回倉庫' : '左鍵：放進背包') : '';
  const w = i => cellHTML(p.weapons[i], { act: p.weapons[i] && un, i, src: 'eq', slot: 'w' + i, tag: `武器${i + 1}${!home && p.cur === i ? ' ▶' : ''}`, tip: tipUn });
  const pack = cellHTML(p.pack, { act: p.pack && un, i: 'pack', src: 'eq', slot: 'pack', tag: '背包', tip: tipUn });
  const th = p.throwSel ? { id: p.throwSel, n: countOf(p.bag, p.throwSel) } : null;
  const thr = cellHTML(th, { act: th && un ? 'unthrow' : null, src: 'eq', slot: 'throw', tag: '投擲 G', tip: '數量是背包裡的數量' + (un ? '|左鍵：取消選擇' : '') });
  const med = cellHTML(p.med, { act: p.med && un, i: 'med', src: 'eq', slot: 'med', tag: '醫療 Q', tip: '用完會自動從背包補上同一種' + (tipUn ? '|' + tipUn : '') });
  return `<div class="grid eqgrid">${w(0)}${w(1)}${pack}${thr}${med}</div>`;
}
// 賣給商人的價格＝價值的 30%（天賦「討價還價」每級再 +5%）；以一整疊的總價計算後無條件捨去
const SELL_RATE = .3;
const sellValue = it => Math.floor(itemValue(it) * SELL_RATE * (1 + TL('trade') * .05));

// --- 右側：自己的裝備＋背包（每種情況點下去的效果不同） ---
function renderRight(mode) {
  const home = state === 'hideout', p = player, cap = bagCap();
  const cells = [];
  for (let i = 0; i < Math.max(cap, p.bag.length); i++) {
    const it = p.bag[i];
    if (!it) { cells.push(cellHTML(null, { src: 'bag', i })); continue; }
    const t = ITEMS[it.id].type, o = { i, src: 'bag' };
    if (mode === 'loot') { o.act = 'put'; o.tip = '左鍵：放進容器'; }
    else if (mode === 'stash') { o.act = 'store'; o.tip = '左鍵：放進倉庫'; }
    else if (mode === 'shop') { if (t !== 'quest' && t !== 'money') { o.act = 'sell'; o.tip = `賣價 $${sellValue(it)}（左鍵賣出）`; } }
    else if (mode === 'bag') {
      o.act = (t === 'weapon' || t === 'pack') ? 'equip' : t === 'throw' ? 'selThrow' : t === 'med' ? 'equipMed' : null;
      o.tip = { equip: '左鍵：裝備', selThrow: '左鍵：設為投擲物', equipMed: '左鍵：放進醫療欄' }[o.act] || '';
      if (t === 'weapon') o.tip += '|Ctrl＋左鍵：裝在 [1]｜Ctrl＋右鍵：裝在 [2]';
      o.tip += (o.tip ? '|' : '') + '右鍵：更多功能（' + (home ? '' : '丟掉、') + '拆分、使用…）';
      o.sel = t === 'throw' && p.throwSel === it.id;
    }
    cells.push(cellHTML(it, o));
  }
  let top = `<button data-act="sortBag" ${used(p.bag) ? '' : 'disabled'}>🧹 整理背包</button> `;   // 每種情況都有整理按鈕
  if (mode === 'stash') top += `<button data-act="storeAll" ${used(p.bag) ? '' : 'disabled'}>📥 背包全部放進倉庫</button>`;
  if (mode === 'shop') {
    const v = junkPlan().total;
    top += `<button data-act="sellJunk" ${v ? '' : 'disabled'}>💰 一鍵賣出無用道具（$${v}）</button><div class="sub">只賣戰利品，目前任務要交的數量會保留。</div>`;
  }
  const hint = ({ loot: '點背包的物品 → 放進容器', stash: '點背包的物品 → 放進倉庫', shop: '點背包的物品 → 賣出',
                 bag: home ? '點武器／背包／投擲物／醫療品來裝備　·　右鍵 更多功能　·　Tab／Esc 關閉' : '左鍵 裝備　右鍵 更多功能（丟掉、拆分…）　·　⚠️ 遊戲不會暫停！' }[mode] || '')
               + '　·　可以用滑鼠拖曳整理';
  $('rightPanel').innerHTML = `<h3>🎒 裝備與背包${home ? `<span class="money-s">💰 $${save.money}</span>` : ''}</h3>
    ${hint ? `<div class="sub">${hint}</div>` : ''}${top}
    <div class="sub" style="margin-top:6px">裝備（滑鼠移上去看說明）</div>${equipHTML(mode)}
    <div class="sub">背包 ${used(p.bag)}/${cap} 格${p.pack ? '' : '（沒有背包：10 格）'}</div><div class="grid">${cells.join('')}</div>`;
}

// --- 左側：野外的容器（小面板） ---
function openLoot(c) {
  closeWindows(); ui.loot = c;                                // 打開容器不會打斷換彈
  if (!c.opened) { c.opened = true; addXP(c.kind === 'safe' ? 15 : c.kind === 'body' ? 2 : 3, c.x, c.y); }   // 第一次打開給經驗
  $('leftPanel').classList.add('small'); show('leftPanel'); show('rightPanel'); refreshPanels();
}
// 第 181 項：F＝照順序拿一個「已經辨識出來」的道具（辨識出來的都排在前面，所以拿第一格）；背包滿了、還沒辨識的不能拿
function lootTakeNext() {
  const c = ui.loot; if (!c) return false;
  if (!c.items.length) return false;
  if (c.found <= 0) { toast('剩下的道具還沒辨識完'); beep(220, .06, .05); return false; }
  const it = c.items[0], before = c.items.length, n0 = it.n, med0 = player.med && player.med.n;
  handleAct('take', { dataset: { i: '0' } });
  const moved = c.items.length < before || it.n !== n0 || (player.med && player.med.n) !== med0;
  if (!moved) { beep(160, .1, .06); refreshPanels(); return false; }   // 背包滿了（提示由 take 顯示）
  refreshPanels(); return true;
}
function renderLootPanel() {
  const c = ui.loot;
  const cells = c.items.map((it, i) => i < c.found ? cellHTML(it, { act: 'take', i, src: 'loot', tip: '左鍵：拿進背包' }) :
    `<div class="cell unk">${i === c.found ? '🔍' : '？'}</div>`).join('');
  $('leftPanel').innerHTML = `<h3>${c.name}</h3><div class="sub">點物品拿進背包　·　F：依序拿取（按住連續拿）　·　WASD／E／Esc 關閉</div>
    ${c.items.length ? `<div class="grid">${cells}</div>` : '<div class="sub">（空的）</div>'}`;
}

// --- 左側：藏身處的倉庫、商店、3D 列印機 ---
// 倉庫的分類頁籤：all 代表全部，其他對應物品的 type
const STASH_TABS = [['all', '全部'], ['weapon', '武器'], ['ammo', '彈藥'], ['med', '醫療'], ['throw', '投擲物'], ['pack', '背包'], ['tool', '工具'], ['loot', '戰利品'], ['quest', '任務']];
let stashTab = 'all';
function renderStash() {
  const tabs = STASH_TABS.map(([k, name]) => {
    const n = k === 'all' ? save.stash.length : save.stash.filter(it => ITEMS[it.id].type === k).length;
    return `<button class="tab ${stashTab === k ? 'sel' : ''}" data-act="stashTab" data-k="${k}">${name} ${n}</button>`;
  }).join('');
  // 只顯示目前頁籤的物品，但 data-i 要用它在倉庫裡真正的位置
  const cells = save.stash.map((it, i) => (stashTab === 'all' || ITEMS[it.id].type === stashTab)
    ? cellHTML(it, { act: 'withdraw', i, src: 'stash', tip: '左鍵：拿出來（武器、背包、醫療品會先裝上）' }) : '').join('');
  $('leftPanel').innerHTML = `<h3>📦 倉庫</h3>
    <div class="sub">點物品拿進背包。倉庫裡的東西死掉也不會遺失。可以用滑鼠拖曳整理。</div>
    <button data-act="sortStash" ${save.stash.length ? '' : 'disabled'}>🧹 整理倉庫</button>
    <div class="tabs">${tabs}</div>
    ${cells ? `<div class="grid">${cells}</div>` : '<div class="sub">（這一類沒有東西）</div>'}`;
}
// 商人的分類頁籤（商人不賣戰利品、任務物品）；每次打開商店都回到「全部」
const SHOP_TABS = [['all', '全部'], ['weapon', '武器'], ['ammo', '彈藥'], ['med', '醫療'], ['throw', '投擲物'], ['pack', '背包'], ['tool', '工具']];
let shopTab = 'all';
function renderShop() {
  const tabs = SHOP_TABS.map(([k, name]) => {               // 頁籤上的數字：這一類有幾樣（還沒解鎖的不算）
    const n = SHOP.filter(([id, , , lv]) => save.fac.work >= lv && (k === 'all' || ITEMS[id].type === k)).length;
    return `<button class="tab ${shopTab === k ? 'sel' : ''}" data-act="shopTab" data-k="${k}">${name} ${n}</button>`;
  }).join('');
  const cells = SHOP.map(([id, n, price, lv], i) => {
    if (shopTab !== 'all' && ITEMS[id].type !== shopTab) return '';
    const it = makeItem(id, n);
    if (save.fac.work < lv) return `<div class="cell lock" data-tip="${tipText(it, `🔒 需要工作台 Lv${lv + 1}`)}"><span class="ic">${iconHTML(id)}</span><span class="nm">${ITEMS[id].name}</span><span class="tag">🔒</span></div>`;
    return cellHTML(it, { act: save.money >= price ? 'buy' : null, i, src: save.money >= price ? 'shop' : null, tag: `$${price}`, tip: save.money >= price ? `價格 $${price}（左鍵購買）` : `價格 $${price}（錢不夠）` });
  }).join('');
  $('leftPanel').innerHTML = `<h3>🛒 商人</h3><div class="sub">點商品購買，會放進背包（滿了就送到倉庫）。<br>要賣東西：點右邊背包裡的物品。</div>
    <div class="tabs">${tabs}</div>
    ${cells ? `<div class="grid">${cells}</div>` : '<div class="sub">（這一類沒有商品）</div>'}`;
}
// （countHome、takeHome：材料可以從倉庫＋背包一起算——第 5 步搬到 03b_quests.js）
// 3D 列印機：每個設施一格（圖示、名稱、等級、等級小點），下面一個升級按鈕；滑鼠移到格子上看升級內容（第 109 項）
let facFlash = null;                                          // 剛升級的那一格（閃一下）
function renderPrinter() {
  const red = s => `<span style='color:#ff6b6b'>${s}</span>`, green = s => `<span style='color:#7dff9a'>${s}</span>`;
  const cards = Object.entries(FACILITIES).map(([key, f]) => {
    const lv = save.fac[key], next = f.levels[lv], maxLv = f.levels.length + 1;
    const [icon, ...nameParts] = f.name.split(' '), name = nameParts.join(' ');
    const dots = Array.from({ length: maxLv }, (_, k) => `<i class="${k <= lv ? 'on' : ''}"></i>`).join('');
    let tip, btn;
    if (!next) { tip = `<b>${f.name}</b>　Lv${lv + 1}（最高）|${f.info(lv)}`; btn = `<button disabled>MAX</button>`; }
    else {
      const okMoney = save.money >= next.money, okItems = next.items.every(([id, n]) => countHome(id) >= n);
      const lines = [`💰 錢 ${(okMoney ? green : red)(`$${save.money} / $${next.money}`)}`,
        ...next.items.map(([id, n]) => { const h = countHome(id); return `${ITEMS[id].name} ${(h >= n ? green : red)(`${h} / ${n}`)}`; })];
      tip = `<b>${f.name}</b>　Lv${lv + 1} → Lv${lv + 2}|現在：${f.info(lv)}|升級後：${green(f.info(lv + 1))}|——需要（擁有 / 需要）——|${lines.join('|')}|（材料算倉庫＋背包，先扣倉庫的）`;
      btn = `<button data-act="upgrade" data-k="${key}" class="${okMoney && okItems ? 'up' : ''}" ${okMoney && okItems ? '' : 'disabled'}>升級</button>`;
    }
    return `<div class="facCard"><div class="facCell ${facFlash === key ? 'flash' : ''}" data-tip="${tip}"><span class="fi">${icon}</span><span class="fn">${name}</span>
      <span class="fl">Lv${lv + 1} / ${maxLv}</span><span class="fd">${dots}</span></div>${btn}</div>`;
  }).join('');
  facFlash = null;
  $('leftPanel').innerHTML = `<h3>🖨️ 3D 列印機</h3><div class="sub">用材料列印零件來升級設施。滑鼠移到格子上看升級內容。</div><div class="facGrid">${cards}</div>`;
}

// --- 任務進度（浣熊的對話、CRT 任務紀錄共用；第 215 項整理）：回傳 [[文字, 是否達成], ...] ---
function taskConds(tk) {
  if (tk.type === 'wip') return [['🚧 這個任務還在製作中，可以先跳過', false]];
  if (tk.type === 'deliver') return tk.items.map(([id, n]) => [`${ITEMS[id].name} ${Math.min(countHome(id), n)}/${n}`, countHome(id) >= n]);
  if (tk.type === 'killExtract') return [[`消滅怪物 ${save.task.prog}/${tk.n}`, save.task.prog >= tk.n], ['之後活著撤離', !!save.task.ext]];
  if (tk.type === 'kill' && tk.where) return [[`打倒倉庫菁英（巨型晶殼獸） ${save.task.prog}/${tk.n}`, save.task.prog >= tk.n]];   // 第 222 項
  if (tk.type === 'visitExtract') return [...tk.places.map(([, name], k) => [`走進${name}`, visited(k)]), ['之後活著撤離', !!save.task.ext]];
  if (tk.type === 'repairExtract') return [[`修好故障路燈 ${save.task.prog}/${tk.n}`, save.task.prog >= tk.n], ['之後活著撤離', !!save.task.ext]];
  return [[`進度 ${save.task.prog}/${tk.n}`, save.task.prog >= tk.n]];
}
const taskReward = tk => tk.final ? '逃離地區（通關）'
  : [...(tk.unlock || []).map(k => `開放${UNLOCK_NAME[k]}`), tk.note || '', tk.reward.money ? '$' + tk.reward.money : '', ...(tk.reward.items || []).map(([id, n]) => `${ITEMS[id].name} ×${n}`)].filter(Boolean).join('、');

// --- 中央：和浣熊說話 ---
// 第 214 項：浣熊倒在樓梯口，要拿抗生素救他；第 215 項：救活後在櫃台後面，任務都找他接、找他回報，也可以從這裡看商品
// ui.npcSay：剛發生的事（救活、完成任務）浣熊要先說的話，關掉視窗就清掉
function renderNpc() {
  const tk = curTask(), say = lines => lines.map(s => `<div style="margin:6px 0">🦝「${s}」</div>`).join('');
  let body;
  if (npcDown()) {
    const need = tk.items[0], have = Math.min(countHome(need[0]), need[1]), can = questCanClaim(tk);
    body = say(can ? ['……那是……抗生素？', '快……給我……']
                   : ['……拜託……幫幫我……', '外面那些凝膠……我被咬傷了，傷口一直在發燒……', '幫我找……抗生素……櫃子、冰箱裡……應該會有……'])
      + `<div class="sub" style="margin-top:10px">${ITEMS[need[0]].name} ${have}/${need[1]}（倉庫＋背包都算）</div>`
      + (can ? `<button class="big" data-act="npcGive">💊 把${ITEMS[need[0]].name}給他</button>　` : '');
  } else {
    body = ui.npcSay ? say(ui.npcSay) + '<div class="dim" style="margin:8px 0">──────────</div>' : '';
    if (!tk) body += say(['該做的都做完了。謝謝你，夥伴。']);
    else {
      const can = questCanClaim(tk), wip = tk.type === 'wip';
      const ch = chapterInfo();
      body += `<div class="sub">📋 ${ch.name}　${ch.n}／${ch.total}・<b>${tk.name}</b></div>` + say(can && !wip ? ['看起來你辦到了？讓我看看。'] : TASK_TALK[tk.id] || [tk.desc])
        + taskConds(tk).map(([t, ok]) => `<div class="sub">　・${t} ${ok ? '<span style="color:#7dff9a">✔</span>' : ''}</div>`).join('')
        + `<div class="sub">　獎勵：${taskReward(tk)}${tk.type === 'deliver' ? '（倉庫＋背包的物品都算）' : ''}</div>`
        + (can ? `<button class="big" data-act="claim" style="margin-top:8px">${wip ? '⏭ 先跳過' : tk.type === 'deliver' ? '📦 交付物品' : '✅ 回報任務'}</button>　` : '');
    }
    body += `<button data-act="npcShop" style="margin-top:8px">🛒 看看商品</button>`;
  }
  $('centerWin').innerHTML = `<h3>🦝 浣熊</h3>${body}<button data-act="cancel" style="float:right">離開</button>`;
}

// --- 中央：CRT 螢幕（任務紀錄） ---
function renderCRT() {
  const tk = curTask();
  const chHead = t => { const c = CHAPTERS.find(c => c.from === t.id); return c ? `<div class="dim" style="margin-top:4px">── ${c.name} ──</div>` : ''; };   // 第 216 項：章節標題
  const list = TASKS.map((t, i) => chHead(t) + (i < taskIndex() ? `<div class="dim">[完成] ${t.name}</div>`
    : i === taskIndex() ? `<div><b>[進行] ${t.name}</b></div>` : `<div class="dim">[鎖定] ？？？？</div>`)).join('');
  let detail;
  if (!tk) detail = `<div>&gt; 所有任務已完成。你已經逃離了這個地區。</div>`;
  else {   // 第 215 項：這裡只能看，任務找浣熊回報
    const cond = taskConds(tk).map(([t, ok]) => `<div>  - ${t} ${ok ? '[OK]' : ''}</div>`).join(''), can = questCanClaim(tk);
    const ch = chapterInfo();
    detail = `<div>&gt; ${ch.name}　${ch.n}／${ch.total}：<b>${tk.name}</b></div><div style="margin:4px 0">${tk.desc}</div>${cond}
      <div class="dim" style="margin-top:4px">獎勵：${taskReward(tk)}${tk.type === 'deliver' ? '　（倉庫＋背包的物品都算）' : ''}</div>
      <div style="margin-top:8px">&gt; ${npcDown() ? (can ? '東西找到了，拿去給門口的浣熊' : '找到之後，拿去給門口的浣熊') : tk.type === 'wip' ? '製作中，可以找浣熊先跳過' : can ? '條件達成，去找浣熊回報' : '完成後去找浣熊回報'}</div>`;
  }
  $('centerWin').innerHTML = `<div>C:\\&gt; TASKLOG.EXE <span class="cur">█</span></div><div class="dim">========================================</div>
    ${list}<div class="dim">========================================</div>${detail}
    <div class="dim" style="margin-top:10px">[E] / [ESC] 關閉</div>`;
}

// --- 中央：床（天賦） ---
const respecCost = () => 200 + talentSpent() * 100;
function renderTalents() {
  const info = levelInfo(save.xp), pts = talentPoints();
  const cols = TALENT_TREES.map(tree => `<div class="tcol"><h4>${tree.name}</h4>${tree.list.map(k => {
    const T = TALENTS[k], r = TL(k);
    return `<div class="talent ${r ? 'on' : ''}"><b>${T.name}</b><span class="rk">${r}/${T.max}</span><div class="sub">${T.desc}（每級）</div>
      <button data-act="talent" data-k="${k}" ${pts > 0 && r < T.max ? '' : 'disabled'}>+1</button></div>`;
  }).join('')}</div>`).join('');
  $('centerWin').innerHTML = `<h3>🧪 藥水研究　<span class="sub">用這段時間的經驗研究新的藥水，永久強化自己</span></h3>
    <div>Lv ${info.lv}　經驗 ${info.need ? info.cur + ' / ' + info.need : 'MAX'}　<b style="color:#7dff9a">可用天賦點：${pts}</b></div>
    <div class="xpbar"><div style="width:${info.need ? info.cur / info.need * 100 : 100}%"></div></div>
    <div class="tcols">${cols}</div>
    <button data-act="respec" ${talentSpent() > 0 && save.money >= respecCost() ? '' : 'disabled'}>重置天賦（$${respecCost()}）</button>
    <button data-act="cancel" style="float:right">關閉</button>`;
}

// --- 中央：床（睡覺）：選要睡多久，介面上直接看到睡醒是幾點、什麼時段 ---
let sleepMin = 480;                                          // 要睡幾分鐘（遊戲時間；預設 8 小時）
function renderSleep() {
  const wake = save.clock + sleepMin, nextDay = wake >= 1440 ? '明天 ' : '';
  const h = Math.floor(sleepMin / 60), m = Math.round(sleepMin % 60);
  const quick = [[8, '睡到上午 8:00'], [13, '睡到下午 13:00'], [20, '睡到晚上 20:00']]
    .map(([hh, txt]) => `<button data-act="sleepTo" data-k="${hh}">${txt}</button>`).join(' ');
  $('centerWin').innerHTML = `<h3>🛏️ 睡覺　<span class="sub">讓時間往前走（例如等天亮再出發）</span></h3>
    <div style="font-size:20px">現在：<b>${clockText(save.clock)}</b></div>
    <div style="margin:12px 0;font-size:22px">
      <button data-act="sleepMinus" ${sleepMin > 60 ? '' : 'disabled'}>－</button>
      睡 <b style="color:#ffe27a">${h} 小時${m ? ' ' + m + ' 分' : ''}</b>
      <button data-act="sleepPlus" ${sleepMin < 720 ? '' : 'disabled'}>＋</button>
    </div>
    <div style="font-size:22px">睡醒時：<b style="color:#9be8ff">${nextDay}${clockText(wake)}</b></div>
    <div style="margin:12px 0">${quick}</div>
    <button class="big" data-act="sleepGo">💤 睡覺</button>
    <button data-act="cancel" style="float:right">關閉</button>`;
}
// --- 中央：地下室出口（出擊前確認） ---
let selectedMap = 0;
const mapLocked = m => m.locked || !isOpen(m.id);           // 第 213 項：還沒做到解鎖任務的地圖也算鎖住
function renderExit() {
  const p = player;
  if (mapLocked(MAPS[selectedMap])) selectedMap = 0;
  const maps = MAPS.map((m, i) => `<div class="mapCard ${mapLocked(m) ? 'lock' : ''} ${i === selectedMap ? 'sel' : ''}" data-act="map" data-i="${i}"><b>${m.name}</b><span>${!m.locked && !isOpen(m.id) ? lockMsg(m.id) : m.desc}</span></div>`).join('');
  const val = [...p.weapons.filter(Boolean), ...(p.pack ? [p.pack] : []), ...p.bag.filter(Boolean)].reduce((s, it) => s + itemValue(it), 0);
  const warns = [];
  if (!p.weapons.some(Boolean)) warns.push('⚠️ 你沒有裝備任何武器！');
  for (const w of p.weapons) if (w && countOf(p.bag, WEAPONS[w.id].ammo) === 0) warns.push(`⚠️ 背包裡沒有${ITEMS[WEAPONS[w.id].ammo].name}（${ITEMS[w.id].name}用）`);
  if (!p.med) warns.push('⚠️ 醫療欄是空的');
  $('centerWin').innerHTML = `<h3>🪜 地下室出口</h3>
    <div class="sub">確認裝備後選擇地圖出發。死掉的話，身上的武器、背包和裡面的東西會全部遺失。</div>
    ${equipHTML('view')}
    <div class="sub">背包 ${used(p.bag)}/${bagCap()} 格　｜　帶出去的總價值 $${val}</div>
    ${warns.map(w => `<div style="color:#ff9a6b;font-size:20px">${w}</div>`).join('')}
    <div class="maps">${maps}</div>
    <button class="big" data-act="go">出發！</button>　<button data-act="cancel">先不要</button>
    <button data-act="reset" style="float:right;margin-top:14px">重置存檔</button>`;
}

// 一鍵賣出的計算：只賣戰利品，目前任務要交的數量留下來
function junkPlan() {
  const keep = {}, tk = curTask(), list = [];
  if (tk && tk.type === 'deliver') for (const [id, n] of tk.items) keep[id] = n;
  let total = 0;
  for (const it of player.bag) {
    if (!it || ITEMS[it.id].type !== 'loot') continue;
    const k = Math.min(it.n, keep[it.id] || 0); if (k) keep[it.id] -= k;
    const sell = it.n - k;
    if (sell > 0) { list.push([it, sell]); total += sellValue({ id: it.id, n: sell }); }
  }
  return { list, total };
}
function removeEmpty(list) { for (let i = list.length - 1; i >= 0; i--) if (list[i] && list[i].n <= 0) removeAt(list, i); }
// 拿東西時，和醫療欄是同一種、而且醫療欄還沒疊滿 → 先疊到醫療欄上（it.n 會減少）；有疊上去就回傳 true
function stackToMed(it) {
  const m = player.med;
  if (!m || m.id !== it.id || m.n >= stackMax(m.id)) return false;
  const k = Math.min(stackMax(m.id) - m.n, it.n); m.n += k; it.n -= k;
  toast(`醫療欄補上${ITEMS[m.id].name} ×${k}`);
  return k > 0;
}
// 背包第 cap 格以後（換小背包後會消失的格子）還有沒有東西；skip：這一格不算（正要拿走的）
const overflowAt = (cap, skip = -1) => player.bag.some((it, k) => it && k >= cap && k !== skip);
// （原本的「破產保護」拿掉了：每張地圖的出生點都有補給箱，裡面有基本手槍和子彈）
// 把一疊醫療品放進醫療欄；原本醫療欄裡的放回背包
function equipMed(from, i) {
  const p = player, it = from[i];
  if (p.med && from !== p.bag && bagFree(p.bag, bagCap()) < 0) { toast('背包滿了，醫療欄原本的東西放不回去！'); return false; }
  removeAt(from, i);
  if (p.med) { if (from === p.bag) setSlot(p.bag, i, p.med); else bagPut(p.bag, p.med); }   // 原本的醫療品放回同一格
  p.med = it; return true;
}
// 裝上一個背包：舊的背包放回背包格子裡；換小背包時，如果會消失的格子上還有東西就不給換
function equipPack(it, from, i) {
  const p = player, old = p.pack, newCap = 10 + PACK[it.id];
  const after = used(p.bag) - (from === p.bag ? 1 : 0) + (old ? 1 : 0);
  if (after > newCap) { toast('換上這個背包後東西會放不下！'); return false; }
  if (overflowAt(newCap, from === p.bag ? i : -1)) { toast(`換上這個背包只剩 ${newCap} 格，先把最後幾格的東西拿出來`); return false; }
  removeAt(from, i); p.pack = it;
  if (old) { if (from === p.bag) setSlot(p.bag, i, old); else bagPut(p.bag, old); }   // 舊背包放回原本那一格
  toast(`裝上了${ITEMS[it.id].name}（背包 ${newCap} 格）`);
  return true;
}

// 所有面板上的按鈕、格子都由這裡處理（data-act 決定要做什麼）
// 第 5 步：原本一長串 if／else 改成「動作表」ACTIONS，每個動作一個函式，內容沒改。
//   參數：el 被點的元素、i 第幾格（數字）、raw 原始的 data-i（可能是 'pack'、'med'）、p 角色
//   回傳 STOP：做完就結束（不自動存檔、不重畫面板）；其他情況照舊：藏身處自動存檔，然後重畫面板
const STOP = 'stop';
const ACTIONS = {
  // ---- 野外 ----
  take(el, i, raw, p) {
    const c = ui.loot, it = c.items[i], t = ITEMS[it.id].type;
    if (stackToMed(it)) { if (it.n <= 0) { c.items.splice(i, 1); c.found--; } beep(700, .03, .05); }   // 先疊到醫療欄上，全部疊完就結束
    if (it.n <= 0) {}
    else if (t === 'weapon' && p.weapons.includes(null)) {      // 武器欄有空位就直接裝上
      const slot = p.weapons.indexOf(null);
      p.weapons[slot] = it; c.items.splice(i, 1); c.found--; if (!curW()) p.cur = slot; toast(`裝備了${ITEMS[it.id].name}`);
    } else if (t === 'pack' && (!p.pack || PACK[it.id] > PACK[p.pack.id])) {   // 還沒背包、或是比身上的大 → 直接背上（背包滿了也可以；原本的放回背包格子，第 135 項）
      if (equipPack(it, c.items, i)) c.found--;
    } else if (t === 'med' && !p.med) {                          // 醫療欄空著就直接放進去
      if (equipMed(c.items, i)) c.found--;
    } else {
      const before = c.items.length;
      if (!moveItem(c.items, i, p.bag, bagCap())) toast('背包滿了！');
      if (c.items.length < before) c.found--;
      if (t === 'throw' && !p.throwSel) p.throwSel = it.id;      // 還沒選投擲物就自動選
    }
    beep(700, .03, .05);
  },
  put(el, i, raw, p) { const it = p.bag[i]; removeAt(p.bag, i); ui.loot.items.unshift(it); ui.loot.found++; },
  unequip(el, i, raw, p) {
    if (raw === 'pack') {   // 卸下背包：只剩 10 格，背包本身也要佔一格
      if (used(p.bag) + 1 > 10 || overflowAt(10)) { toast('背包第 11 格以後還有東西（或放不下），先拿出來再卸下背包！'); return STOP; }
      bagPut(p.bag, p.pack); p.pack = null;
    } else if (raw === 'med') {
      if (bagFree(p.bag, bagCap()) < 0) { toast('背包滿了！'); return STOP; }
      bagPut(p.bag, p.med); p.med = null; p.healT = 0;
    } else {
      if (bagFree(p.bag, bagCap()) < 0) { toast('背包滿了！'); return STOP; }
      bagPut(p.bag, p.weapons[i]); p.weapons[i] = null; p.reloadT = 0;
      if (!p.weapons[p.cur]) p.cur = p.weapons[0] ? 0 : 1;
    }
  },
  equip(el, i, raw, p) {
    const it = p.bag[i];
    if (ITEMS[it.id].type === 'pack') equipPack(it, p.bag, i);
    else {
      let slot = p.weapons.indexOf(null); if (slot < 0) slot = p.cur;
      const old = p.weapons[slot];
      if (old) p.bag[i] = old; else removeAt(p.bag, i);       // 換下來的武器放回同一格
      p.weapons[slot] = it; p.cur = slot; p.reloadT = 0;
    }
  },
  equipMed(el, i, raw, p) { if (equipMed(p.bag, i)) p.healT = 0; },
  stashTab(el) { stashTab = el.dataset.k; },
  shopTab(el) { shopTab = el.dataset.k; },
  selThrow(el, i, raw, p) { p.throwSel = p.bag[i].id; toast(`投擲物改成${ITEMS[p.throwSel].name}（按 G 丟）`); },
  unthrow(el, i, raw, p) { p.throwSel = null; },
  sortBag(el, i, raw, p) { sortList(p.bag); toast('背包整理好了'); beep(760, .05, .05, 'sine'); },
  sortStash() { sortList(save.stash); toast('倉庫整理好了'); beep(760, .05, .05, 'sine'); },
  use() { closeWindows(); startHeal(); return STOP; },
  drop(el, i, raw, p) {   // 丟在地上：在角色腳邊附近（稍微散開），顯示成漂浮的小圖示
    const it = p.bag[i]; removeAt(p.bag, i); FLOOR = p.fl || null;
    for (let k = 0; k < 12; k++) {
      const a = rr(0, 6.28), d = rr(8, 18), x = p.x + Math.cos(a) * d, y = p.y + 4 + Math.sin(a) * d;
      if (!hitsWall(x, y, 3) || k === 11) { R.drops.push({ it, x, y, ph: rr(0, 6.28), fl: p.fl }); break; }   // 掉在玩家所在的樓層
    }
    beep(400, .04, .05, 'triangle');
  },
  // ---- 藏身處：倉庫 ----
  withdraw(el, i, raw, p) {
    const it = save.stash[i], t = ITEMS[it.id].type;
    if (stackToMed(it) && it.n <= 0) save.stash.splice(i, 1);  // 先疊到醫療欄上
    if (it.n <= 0) {}
    else if (t === 'weapon' && p.weapons.includes(null)) p.weapons[p.weapons.indexOf(null)] = save.stash.splice(i, 1)[0];
    else if (t === 'pack' && !p.pack) equipPack(it, save.stash, i);
    else if (t === 'med' && !p.med) equipMed(save.stash, i);
    else {
      if (!moveItem(save.stash, i, p.bag, bagCap())) toast('背包滿了！');
      if (t === 'throw' && !p.throwSel) p.throwSel = it.id;
    }
  },
  store(el, i, raw, p) { moveItem(p.bag, i, save.stash, Infinity); },
  storeAll(el, i, raw, p) { for (const it of p.bag) if (it) addItem(save.stash, { ...it }); p.bag.length = 0; toast('背包的東西都放進倉庫了'); beep(800, .06, .05, 'sine'); },
  unequipStash(el, i, raw, p) {
    if (raw === 'pack') {
      if (used(p.bag) > 10 || overflowAt(10)) { toast('背包第 11 格以後還有東西（或太多），先放一些進倉庫！'); return STOP; }
      save.stash.push(p.pack); p.pack = null;
    } else if (raw === 'med') { addItem(save.stash, p.med); p.med = null;
    } else { save.stash.push(p.weapons[i]); p.weapons[i] = null; }
  },
  // ---- 藏身處：商店 ----
  buy(el, i, raw, p) {
    const [id, n, price] = SHOP[i];
    if (save.money >= price) {
      save.money -= price;
      const it = makeItem(id, n), t = ITEMS[id].type, nm = ITEMS[id].name;
      // 第 106 項：那個裝備欄空著就直接裝上（已經有裝備的不換掉）
      stackToMed(it);                                        // 醫療欄是同一種、還沒疊滿 → 先疊上去
      if (it.n <= 0) {}
      else if (t === 'weapon' && p.weapons.includes(null)) {
        const slot = p.weapons.indexOf(null); p.weapons[slot] = it; if (!curW()) p.cur = slot;
        toast(`已裝備：${nm}（武器欄 ${slot + 1}）`);
      } else if (t === 'pack' && !p.pack) { equipPack(it, [it], 0); }
      else if (t === 'med' && !p.med) { p.med = it; toast(`已裝備：${nm}（醫療欄）`); }
      else {
        if (!addItem(p.bag, it, bagCap())) { addItem(save.stash, it); toast('背包滿了，多的送到倉庫'); }
        if (t === 'throw' && !p.throwSel) { p.throwSel = id; toast(`已裝備：${nm}（投擲物）`); }
      }
      beep(1000, .05, .06, 'sine');
    }
  },
  sell(el, i, raw, p) { save.money += sellValue(p.bag[i]); removeAt(p.bag, i); beep(1000, .05, .06, 'sine'); },
  sellJunk(el, i, raw, p) {
    const plan = junkPlan();
    for (const [it, k] of plan.list) it.n -= k;
    removeEmpty(p.bag); save.money += plan.total;
    toast(`賣出無用道具，獲得 $${plan.total}`); beep(1200, .08, .06, 'sine');
  },
  // ---- 藏身處：3D 列印機、CRT、床、出口 ----
  upgrade(el) {
    const key = el.dataset.k, next = FACILITIES[key].levels[save.fac[key]];
    // 第 5 步補上的檢查：原本只靠按鈕變灰擋住；已滿級、錢或材料不夠時不升級
    if (!next || save.money < next.money || next.items.some(([id, n]) => countHome(id) < n)) { toast('錢或材料不夠，不能升級'); return; }
    save.money -= next.money; for (const [id, n] of next.items) takeHome(id, n);
    save.fac[key]++; facFlash = key;
    toast(`${FACILITIES[key].name}升到 Lv${save.fac[key] + 1}：${FACILITIES[key].info(save.fac[key])}`); beep(880, .2, .08, 'sine');
  },
  npcGive() {                                                // 第 214 項：把抗生素給浣熊＝完成「救援浣熊」
    const tk = curTask(); if (!tk || !tk.npc) return;
    if (!questClaim()) { toast('東西還不夠'); return; }
    beep(1000, .2, .08, 'sine');
    toast(`完成任務「${tk.name}」！　🔓 浣熊把櫃台整理好了，商店開張`);
    ui.npcSay = ['……呼。藥效開始了，謝謝你，我欠你一條命。', '這裡本來是我的店。東西都亂成一團了……我先把櫃台整理出來。', '之後有什麼事，就到櫃台找我。'];
  },
  npcShop() { openStation('shop'); return STOP; },           // 第 215 項：從浣熊的對話打開商店
  claim() {                                                  // 第 215 項：找浣熊回報任務（任務規則在 03b_quests.js 的 questClaim）
    if (curTask() && curTask().npc) return;                  // 第 214 項：救援浣熊要用 npcGive
    const tk = questClaim();
    if (!tk) { toast('任務條件還沒達成'); return; }           // 第 5 步補上的檢查：原本只靠按鈕變灰擋住
    beep(1000, .2, .08, 'sine');
    if (tk.final) { syncLoadout(); writeSave(); showVictory(); return STOP; }
    toast(`完成任務「${tk.name}」！` + (tk.unlock ? `　🔓 開放：${tk.unlock.map(k => UNLOCK_NAME[k]).join('、')}` : ''));
    ui.npcSay = [tk.type === 'wip' ? '好吧，這件事以後再說。' : '做得好！', ...(tk.unlock || []).map(k => BUILT_TALK[k]).filter(Boolean)];
  },
  talent(el) {
    const k = el.dataset.k;
    if (talentPoints() > 0 && TL(k) < TALENTS[k].max) { save.talents[k] = TL(k) + 1; beep(1000, .1, .06, 'sine'); }
  },
  sleepMinus() { sleepMin = Math.max(60, Math.ceil(sleepMin / 60) * 60 - 60); },
  sleepPlus() { sleepMin = Math.min(720, Math.floor(sleepMin / 60) * 60 + 60); },
  sleepTo(el) { const d = (+el.dataset.k * 60 - save.clock + 1440) % 1440; sleepMin = d < 1 ? 1440 : d; },   // 剛好睡到那個時間
  sleepGo() {                                                // 畫面變黑 → 時間跳過去 → 再亮起來
    const mins = sleepMin; closeWindows();
    irisSwap(() => { save.clock = (save.clock + mins) % 1440; writeSave(); toast(`睡醒了：${clockText(save.clock)}`); });
    return STOP;
  },
  respec() {
    // 第 5 步補上的檢查：原本只靠按鈕變灰擋住；沒點過天賦、或錢不夠時不重置
    if (talentSpent() <= 0 || save.money < respecCost()) { toast('錢不夠，不能重置天賦'); return; }
    save.money -= respecCost(); save.talents = {}; toast('天賦已重置');
  },
  map(el, i) { if (!mapLocked(MAPS[i])) selectedMap = i; },
  go() {   // 出發：關掉視窗 → 黑幕縮到角色身上 → 全黑時載入地圖 → 從角色身上擴大
    syncLoadout(); writeSave(); closeWindows(); const id = selectedMap;
    irisClose(() => startLoading(id)); return STOP;          // 第 196 項：全黑之後先播約 1 秒的讀取畫面，再載入地圖
  },
  cancel() { closeWindows(); return STOP; },
  reset() { if (confirm('確定要刪除存檔、從頭開始嗎？')) { save = newSave(); writeSave(); showScreen('hideout'); } return STOP; },
};
function handleAct(act, el) {
  const raw = el.dataset.i, i = +raw;
  const fn = ACTIONS[act];
  if (fn && fn(el, i, raw, player) === STOP) return;
  if (state === 'hideout') { syncLoadout(); writeSave(); }
  refreshPanels();
}
// 「只開背包」的畫面（出擊中按 Tab、藏身處按 Tab）
const bagOnly = () => (state === 'raid' && ui.bag && !ui.loot) || (state === 'hideout' && ui.view && !ui.panel);
// 第 107 項：把背包第 i 格的武器裝到指定的武器欄（slot 0＝[1]、1＝[2]）；那一欄有槍就互換（舊的放回這一格）
function equipTo(i, slot) {
  const p = player, it = p.bag[i];
  if (!it || ITEMS[it.id].type !== 'weapon') return;
  const old = p.weapons[slot];
  if (old) p.bag[i] = old; else removeAt(p.bag, i);
  p.weapons[slot] = it;
  if (p.cur === slot) { p.reloadT = 0; p.cd = .25; }        // 換掉的是手上那把：和切槍一樣
  if (!p.weapons[p.cur]) p.cur = slot;
  toast(`${ITEMS[it.id].name} 裝在武器欄 [${slot + 1}]`); beep(500, .03, .05);
  if (state === 'hideout') { syncLoadout(); writeSave(); }
  refreshPanels();
}
for (const id of ['leftPanel', 'rightPanel', 'centerWin']) {
  $(id).addEventListener('click', ev => {             // 左鍵
    if (Date.now() - ctxClosedAt < 50) return;
    const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
    // Ctrl＋左鍵（只開背包時、點武器）→ 裝在 [1]
    if (ev.ctrlKey && bagOnly() && el.dataset.src === 'bag' && player.bag[+el.dataset.i] && ITEMS[player.bag[+el.dataset.i].id].type === 'weapon') { equipTo(+el.dataset.i, 0); return; }
    handleAct(el.dataset.act, el);
  });
  $(id).addEventListener('contextmenu', ev => {       // 右鍵：Ctrl＋右鍵裝在 [2]；其他跳出道具選單
    ev.preventDefault();
    const cell = ev.target.closest('.cell[data-src]');
    if (cell && ev.ctrlKey && bagOnly() && cell.dataset.src === 'bag' && player.bag[+cell.dataset.i] && ITEMS[player.bag[+cell.dataset.i].id].type === 'weapon') { equipTo(+cell.dataset.i, 1); return; }
    if (cell) openCtx(cell, ev.clientX, ev.clientY);
  });
}

// ===== 道具的右鍵選單（第 108 項）=====
// 依「這格是哪裡的道具」＋「現在開的是什麼畫面」列出可以做的事；點選單外面、Esc、關掉介面就關閉（遊戲不暫停）
let ctxClosedAt = 0;
function closeCtx() { const m = $('ctxMenu'); if (m && !m.classList.contains('hidden')) { m.classList.add('hidden'); ctxClosedAt = Date.now(); } $('splitWin').classList.add('hidden'); }
function cellItem(cell) {                                    // 這一格是哪個道具、在哪個清單裡
  const p = player, src = cell.dataset.src, i = +cell.dataset.i, slot = cell.dataset.slot;
  if (src === 'bag') return { it: p.bag[i], list: p.bag, i, src };
  if (src === 'stash') return { it: save.stash[i], list: save.stash, i, src };
  if (src === 'eq') {
    if (slot === 'w0' || slot === 'w1') return { it: p.weapons[+slot[1]], src, slot };
    if (slot === 'pack') return { it: p.pack, src, slot };
    if (slot === 'med') return { it: p.med, src, slot };
  }
  return null;
}
function openCtx(cell, cx, cy) {
  const c = cellItem(cell); if (!c || !c.it) return;
  const p = player, it = c.it, t = ITEMS[it.id].type, home = state === 'hideout', opts = [];
  const mode = state === 'raid' ? (ui.loot ? 'loot' : 'bag') : ui.panel === 'stash' ? 'stash' : ui.panel === 'shop' ? 'shop' : 'bag';
  const act = (label, fn) => opts.push([label, fn]);
  const done = () => { if (home) { syncLoadout(); writeSave(); } refreshPanels(); };
  if (c.src === 'bag') {
    if (t === 'weapon') { act('🔫 裝在武器 [1]', () => equipTo(c.i, 0)); act('🔫 裝在武器 [2]', () => equipTo(c.i, 1)); }
    if (t === 'pack') act('🎒 裝備', () => { equipPack(it, p.bag, c.i); done(); });
    if (t === 'throw') act('💣 設為投擲物', () => { p.throwSel = it.id; toast(`投擲物改成${ITEMS[it.id].name}（按 G 丟）`); done(); });
    if (t === 'med') { act('🩹 使用', () => healFrom(it)); act('⛑️ 放進醫療欄', () => { if (equipMed(p.bag, c.i)) p.healT = 0; done(); }); }
  }
  if (c.src === 'eq' && c.slot === 'med') act('🩹 使用', () => startHeal());
  if (t === 'weapon' && it.mag > 0) act(`⏏️ 退出子彈（${it.mag} 發）`, () => { unloadAmmo(it, c.src === 'stash' ? save.stash : p.bag, c.src === 'stash' ? Infinity : bagCap()); done(); });
  if (it.n >= 2 && (c.src === 'bag' || c.src === 'stash')) act('✂️ 拆分', () => openSplit(c));
  if (c.src === 'bag' && mode === 'stash') act('📦 放進倉庫', () => handleAct('store', fakeEl(c.i)));
  if (c.src === 'stash') act('🎒 拿出來', () => handleAct('withdraw', fakeEl(c.i)));
  if (c.src === 'bag' && mode === 'shop' && t !== 'quest' && t !== 'money') act(`💰 賣出（$${sellValue(it)}）`, () => handleAct('sell', fakeEl(c.i)));
  if (c.src === 'bag' && mode === 'loot') act('📥 放進容器', () => handleAct('put', fakeEl(c.i)));
  if (c.src === 'bag' && !home) act('🗑️ 丟掉', () => handleAct('drop', fakeEl(c.i)));
  if (!opts.length) return;
  const m = $('ctxMenu');
  m.innerHTML = `<div class="ctxT">${ITEMS[it.id].name}${it.n > 1 ? ' ×' + it.n : ''}</div>` + opts.map(([l], k) => `<button data-k="${k}">${l}</button>`).join('');
  m.classList.remove('hidden'); $('tip').classList.add('hidden');
  m.style.left = Math.min(cx, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(cy, innerHeight - m.offsetHeight - 8) + 'px';
  m.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; closeCtx(); opts[+b.dataset.k][1](); };
}
// 退出子彈：彈匣裡的子彈變成彈藥放回清單（能疊先疊）；放不下的留在彈匣裡
function unloadAmmo(w, list, cap) {
  const W = WEAPONS[w.id], a = makeItem(W.ammo, w.mag), total = w.mag;
  addItem(list, a, cap);
  const out = total - a.n; w.mag = a.n;
  if (w === curW() && player) player.reloadT = 0;
  toast(a.n > 0 ? `空間不夠，只退出了 ${out} 發` : `退出了 ${out} 發${ITEMS[W.ammo].name}`); beep(600, .04, .05);
}
// 拆分：小視窗選要分出幾個（預設一半），分出來的那疊放到第一個空格
function openSplit(c) {
  const it = c.it, w = $('splitWin');
  let k = Math.floor(it.n / 2);
  const draw = () => {
    w.innerHTML = `<h3>✂️ 拆分 ${ITEMS[it.id].name}（共 ${it.n}）</h3>
      <div class="sub">分出 <b>${k}</b> 個，留下 ${it.n - k} 個</div>
      <div style="display:flex;gap:6px;align-items:center;margin:8px 0">
        <button data-s="-1">－</button><input type="range" min="1" max="${it.n - 1}" value="${k}" style="flex:1"><button data-s="1">＋</button></div>
      <button data-s="ok" class="big" style="font-size:18px;padding:4px 16px">確定</button> <button data-s="no">取消</button>`;
    w.querySelector('input').oninput = e => { k = +e.target.value; draw(); };
  };
  draw(); w.classList.remove('hidden');
  w.onclick = ev => {
    const s = ev.target.closest('button'); if (!s) return;
    if (s.dataset.s === 'no') { w.classList.add('hidden'); return; }
    if (s.dataset.s === 'ok') {
      w.classList.add('hidden');
      if (c.list !== save.stash && bagFree(c.list, bagCap()) < 0) { toast('背包沒有空格，不能拆分'); return; }
      it.n -= k;
      if (c.list === save.stash) save.stash.splice(c.i + 1, 0, { ...it, n: k }); else bagPut(c.list, { ...it, n: k });
      toast(`分出了 ${k} 個${ITEMS[it.id].name}`);
      if (state === 'hideout') { syncLoadout(); writeSave(); }
      refreshPanels(); return;
    }
    k = clamp(k + +s.dataset.s, 1, it.n - 1); draw();
  };
}
addEventListener('mousedown', ev => { const m = $('ctxMenu'); if (m && !m.classList.contains('hidden') && !m.contains(ev.target)) closeCtx(); }, true);
addEventListener('keydown', ev => { if (ev.code === 'Escape') closeCtx(); }, true);
// ===== 整理按鈕：同種道具合併成疊 → 依種類排 → 同種類裡價值高的排前面 =====
const TYPE_ORDER = { money: -1, weapon: 0, ammo: 1, med: 2, throw: 3, pack: 4, tool: 4.5, quest: 5, loot: 6 };   // 第 217 項：工具排在背包後面
function sortList(list) {
  const merged = [];
  for (const it of list) { if (!it) continue; if (stackMax(it.id) > 1) addItem(merged, { ...it }); else merged.push(it); }   // 空格跳過（整理後從第一格排好）
  merged.sort((a, b) => (TYPE_ORDER[ITEMS[a.id].type] - TYPE_ORDER[ITEMS[b.id].type])
    || (ITEMS[b.id].value - ITEMS[a.id].value) || a.id.localeCompare(b.id) || b.n - a.n);
  list.length = 0; list.push(...merged);
}

// ===== 拖曳道具 =====
// 按住格子拖動超過 5 像素才算拖曳（沒拖就是一般的點擊）。被拖的道具半透明跟著滑鼠，可以放的地方會亮起來
// 放下的效果大多和「點一下」一樣（拿、放、賣、買、裝備、卸下），另外還可以：
//   背包裡互換位置／同種合併成一疊、倉庫裡互換位置、拖到指定的武器欄、兩把武器互換
let drag = null, dragEndT = 0;
const fakeEl = i => ({ dataset: { i: String(i) } });       // 給 handleAct 用的「假格子」
// 算出「從 s 放到 target」要做什麼；不能放就回傳 null（同一個函式也用來判斷要不要亮起來）
function dropAction(s, target) {
  if (!target) return null;
  const p = player, cell = target.closest('.cell[data-src]'), panel = target.closest('#leftPanel, #rightPanel');
  // 背包的道具拖到介面外面（遊戲畫面上）放開 → 丟在地上（只有野外可以丟）
  if (!panel) return s.src === 'bag' && state === 'raid' && target.closest('#stage') ? () => handleAct('drop', fakeEl(s.i)) : null;
  const tSrc = cell ? cell.dataset.src : null, tI = cell ? cell.dataset.i : null, tSlot = cell ? cell.dataset.slot : null;
  const left = panel && panel.id === 'leftPanel', it = s.src === 'eq' ? null : s.src === 'bag' ? p.bag[s.i] : null;
  const typ = id => ITEMS[id].type;
  if (s.src === 'bag') {
    const t = typ(it.id);
    if (left) {                                              // 背包 → 左邊（容器、倉庫、商店）
      if (ui.loot) return () => handleAct('put', fakeEl(s.i));
      if (ui.panel === 'stash') return () => handleAct('store', fakeEl(s.i));
      if (ui.panel === 'shop' && t !== 'quest' && t !== 'money') return () => handleAct('sell', fakeEl(s.i));
      return null;
    }
    if (tSrc === 'eq') {                                     // 背包 → 裝備欄的某一格
      if ((tSlot === 'w0' || tSlot === 'w1') && t === 'weapon') return () => {
        const k = +tSlot[1], old = p.weapons[k];
        if (old) p.bag[s.i] = old; else removeAt(p.bag, s.i);
        p.weapons[k] = it; p.reloadT = 0; if (!curW()) p.cur = k; finishDrag();
      };
      if (tSlot === 'pack' && t === 'pack') return () => handleAct('equip', fakeEl(s.i));
      if (tSlot === 'throw' && t === 'throw') return () => handleAct('selThrow', fakeEl(s.i));
      if (tSlot === 'med' && t === 'med') return () => handleAct('equipMed', fakeEl(s.i));
      return null;
    }
    if (tSrc === 'bag' && tI !== null && +tI !== s.i) {      // 背包裡：換位置／合併
      const j = +tI, other = p.bag[j];
      return () => {
        if (!other) { p.bag[s.i] = null; setSlot(p.bag, j, it); }                // 拖到空格：放在那一格
        else if (other.id === it.id && stackMax(it.id) > 1 && other.n < stackMax(it.id)) {   // 同種、還沒疊滿：合併
          const k = Math.min(stackMax(it.id) - other.n, it.n); other.n += k; it.n -= k;
          if (it.n <= 0) removeAt(p.bag, s.i);
        } else { p.bag[j] = it; p.bag[s.i] = other; }                            // 不同的：交換
        finishDrag();
      };
    }
    return null;
  }
  if (s.src === 'eq') {                                      // 裝備欄 → 背包／倉庫／另一把武器的格子
    const slotI = s.slot === 'pack' ? 'pack' : s.slot === 'med' ? 'med' : s.slot[1];
    if (tSrc === 'eq' && (s.slot === 'w0' || s.slot === 'w1') && (tSlot === 'w0' || tSlot === 'w1') && tSlot !== s.slot)
      return () => { [p.weapons[0], p.weapons[1]] = [p.weapons[1], p.weapons[0]]; p.cur = 1 - p.cur; p.reloadT = 0; finishDrag(); };
    if (left) return ui.panel === 'stash' && s.slot !== 'throw' ? () => handleAct('unequipStash', fakeEl(slotI)) : null;
    if (tSrc === 'eq') return null;
    if (s.slot === 'throw') return () => handleAct('unthrow', fakeEl(0));
    return () => handleAct('unequip', fakeEl(slotI));
  }
  if (s.src === 'stash') {
    if (left) {                                              // 倉庫裡：換位置／合併
      if (tSrc !== 'stash' || +tI === s.i) return null;
      return () => {
        const a = save.stash[s.i], b = save.stash[+tI];
        if (a.id === b.id && stackMax(a.id) > 1 && b.n < stackMax(a.id)) {
          const k = Math.min(stackMax(a.id) - b.n, a.n); b.n += k; a.n -= k; if (a.n <= 0) save.stash.splice(s.i, 1);
        } else { save.stash[s.i] = b; save.stash[+tI] = a; }
        finishDrag();
      };
    }
    return () => handleAct('withdraw', fakeEl(s.i));       // 倉庫 → 右邊（背包、裝備欄）
  }
  if (s.src === 'loot') {
    if (left) return null;
    const it2 = ui.loot.items[s.i];
    // 箱子裡的醫療品拖到醫療欄：同一種就疊上去（take 會處理）；不同種就換上（原本的放回背包）
    if (tSlot === 'med' && ITEMS[it2.id].type === 'med' && (!p.med || p.med.id !== it2.id))
      return () => { if (equipMed(ui.loot.items, s.i)) { ui.loot.found--; p.healT = 0; } finishDrag(); };
    return () => handleAct('take', fakeEl(s.i));
  }
  if (s.src === 'shop') return left ? null : () => handleAct('buy', fakeEl(s.i));
  return null;
}
function finishDrag() { if (state === 'hideout') { syncLoadout(); writeSave(); } beep(700, .03, .04); refreshPanels(); }
// 取消拖曳：把影子、變淡、亮框全部清掉（保險：任何情況下都不會留下殘影）
function cancelDrag() {
  document.querySelectorAll('#dragGhost').forEach(g => g.remove());
  document.querySelectorAll('.dragging, .drop-ok').forEach(e => e.classList.remove('dragging', 'drop-ok'));
  drag = null;
}
document.addEventListener('dragstart', ev => ev.preventDefault());   // 不讓瀏覽器自己的「拖曳圖片／文字」接手
addEventListener('blur', cancelDrag);                                 // 切換視窗
document.addEventListener('mouseleave', () => { if (drag && drag.on) cancelDrag(); });   // 滑鼠移出遊戲視窗
document.addEventListener('mousedown', ev => {
  if (ev.button !== 0) return;
  cancelDrag();                                              // 開始新的拖曳前，先清掉上一次可能殘留的
  const el = ev.target.closest('.cell[data-src]');
  if (!el || el.classList.contains('empty')) return;
  drag = { el, src: el.dataset.src, i: el.dataset.i !== undefined ? +el.dataset.i : null, slot: el.dataset.slot, x0: ev.clientX, y0: ev.clientY, on: false };
});
document.addEventListener('mousemove', ev => {
  if (!drag) return;
  if (!drag.on) {
    if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 5) return;
    drag.on = true;                                          // 開始拖：做一個半透明的「影子」跟著滑鼠
    const g = drag.el.cloneNode(true); g.id = 'dragGhost'; drag.ghost = g;
    g.style.cssText = 'position:fixed;z-index:80;pointer-events:none;opacity:.75;transform:translate(-50%,-50%) scale(1.05)';
    document.body.appendChild(g); drag.el.classList.add('dragging'); $('tip').classList.add('hidden');
  }
  drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
  // 滑鼠底下可以放的話，那一格（或整個面板）亮起來
  document.querySelectorAll('.drop-ok').forEach(e => e.classList.remove('drop-ok'));
  const t = document.elementFromPoint(ev.clientX, ev.clientY);
  if (t && dropAction(drag, t)) (t.closest('.cell[data-src]') || t.closest('#leftPanel, #rightPanel')).classList.add('drop-ok');
});
document.addEventListener('mouseup', ev => {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.on) return;                                         // 沒拖：交給一般的點擊處理
  drag = d; cancelDrag();                                    // 清掉影子、變淡、亮框
  dragEndT = performance.now();                              // 剛拖完的那一下不要被當成點擊
  const fn = dropAction(d, document.elementFromPoint(ev.clientX, ev.clientY));
  if (fn) fn();                                              // 不能放：什麼都不做（道具回到原位）
});
document.addEventListener('click', ev => { if (performance.now() - dragEndT < 50) { ev.stopPropagation(); ev.preventDefault(); } }, true);

// 滑鼠移到有 data-tip 的格子上，就顯示說明
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest('[data-tip]'), tip = $('tip');
  if (!el) { tip.classList.add('hidden'); return; }
  tip.innerHTML = el.dataset.tip.split('|').join('<br>'); tip.classList.remove('hidden');
});
document.addEventListener('mousemove', ev => { const tip = $('tip'); tip.style.left = ev.clientX + 14 + 'px'; tip.style.top = ev.clientY + 14 + 'px'; });

// ===== 金手指（測試用）=====
// CHEAT 改成 false：按鈕就消失、功能關掉。要整個刪除：刪掉這個區塊、HTML 的 #cheatBtn、CSS 的 #cheatBtn
const CHEAT = true;
function cheatMoney() {
  if (!CHEAT) return;
  save.money += 10000; writeSave();
  toast('💰 金手指：+$10,000'); beep(880, .08, .06, 'sine');
  updateHomeHUD(); if (ui.panel) refreshPanels();
}
if (!CHEAT) $('cheatBtn').remove();
// ===== 金手指 結束 =====

// at：在哪個設備旁邊打開的（走開了就關掉用；第 215 項：在櫃台和浣熊說話時，panel 是 npc、at 是 shop）
function openStation(id, at = id) {
  closeWindows(); ui.panel = id; ui.at = at;
  if (id === 'shop') shopTab = 'all';                      // 每次打開商店都從「全部」開始
  if (id === 'crt' || id === 'exit' || id === 'bed' || id === 'lab' || id === 'npc') { if (id === 'crt') $('centerWin').classList.add('crt'); show('centerWin'); }
  else { show('leftPanel'); show('rightPanel'); }
  beep(600, .04, .05, 'sine'); refreshPanels();
}
function homeKey(code) {
  if (code === 'Escape') closeWindows();
  else if (code === 'KeyE') { if (ui.panel) closeWindows(); else { const s = nearestStation(); if (s && !isOpen(s.id)) { toast(junkMsg(s.id)); beep(220, .08, .05, 'square'); } else if (s) s.id === 'shop' ? openStation('npc', 'shop') : openStation(s.id); } }   // 第 215 項：櫃台先和浣熊說話
  else if (code === 'Tab') { const open = ui.view; closeWindows(); if (!open) { ui.view = true; show('rightPanel'); refreshPanels(); } }
  else if (anyUI()) return;
  else if (code === 'Space') startRoll();
  else if (code === 'KeyR') startReload();       // 靶場裡換彈免費；靶場外（地下室）會用背包裡的子彈
  else if (code === 'KeyG') wheelKeyDown();       // 短按丟（只有在靶場裡丟得出去）、長按開圓盤
  else if (code === 'Digit1') switchWeapon(0);
  else if (code === 'Digit2') switchWeapon(1);
}

