'use strict';
// ===== 2. 遊戲資料 =====
const VW = 480, VH = 270, TILE = 16;   // 畫面解析度 480x270（低解析度 = 像素感），每格 16 像素
// 背包格數：沒背包 10 格，再加上裝備中背包的格數
const PACK = { bp_s: 4, bp_m: 8, bp_l: 12 };
const bagCap = () => 10 + (player && player.pack ? PACK[player.pack.id] : 0);

// 物品清單：name 名稱、type 種類、value 價值、stack 一格最多疊幾個、q 指定品質（0 灰 1 藍 2 紫 3 金；沒寫就照價值）
const ITEMS = {
  pistol:  { name: '手槍',     type: 'weapon', value: 200,  q: 0 },   // 目前的武器品質都固定是灰色
  smg:     { name: '衝鋒槍',   type: 'weapon', value: 600,  q: 0 },
  shotgun: { name: '霰彈槍',   type: 'weapon', value: 700,  q: 0 },
  rifle:   { name: '突擊步槍', type: 'weapon', value: 1400, q: 0 },
  pistol_b:{ name: '基本手槍', type: 'weapon', value: 1,    q: 0 },   // 出生點補給箱免費給的，只能賣 $1
  ammo_p:  { name: '手槍彈',   type: 'ammo', value: 1, stack: 60 },
  ammo_s:  { name: '霰彈',     type: 'ammo', value: 6, stack: 30 },
  ammo_r:  { name: '步槍彈',   type: 'ammo', value: 5, stack: 60 },
  bandage: { name: '繃帶',     type: 'med', value: 40, heal: 30, useTime: 1.5, stack: 5 },
  medkit:  { name: '急救包',   type: 'med', value: 160, heal: 80, useTime: 3, stack: 2 },
  can:     { name: '罐頭',     type: 'loot', value: 30, stack: 5 },
  battery: { name: '電池',     type: 'loot', value: 55, stack: 5 },
  parts:   { name: '機械零件', type: 'loot', value: 80, stack: 5 },
  meds:    { name: '抗生素',   type: 'loot', value: 130, stack: 3 },
  watch:   { name: '金錶',     type: 'loot', value: 320 },
  drive:   { name: '加密硬碟', type: 'loot', value: 480 },
  gold:    { name: '金條',     type: 'loot', value: 1100 },
  shard:   { name: '晶核碎片', type: 'loot', value: 45, stack: 10 },   // 怪物身上的發光核心碎片
  // 金幣：野外撿到的錢。佔背包一格、堆疊沒有上限；成功撤離回到藏身處時自動存進錢包（1 枚＝$1），死掉就遺失
  coin:    { name: '金幣',     type: 'money', value: 1, stack: Infinity, q: 3 },
  radio:   { name: '軍用無線電', type: 'quest', value: 0 },
  barmap:  { name: '封鎖區手繪地圖', type: 'loot', value: 120 },   // 第 173 項：放在背包裡時，地圖（M）上標出所有封鎖線和缺口   // 任務物品：不能賣
  grenade: { name: '手榴彈',   type: 'throw', value: 120, stack: 3, desc: '落地後爆炸，範圍傷害（太近自己也會受傷）' },
  flash:   { name: '閃光彈',   type: 'throw', value: 90,  stack: 3, desc: '範圍內的敵人幾秒內看不到你' },
  banana:  { name: '香蕉',     type: 'throw', value: 15,  stack: 5, desc: '丟在地上變香蕉皮，敵人踩到會滑倒' },
  // 第 217 項：工具——放在背包裡就能用，用了不會消失（扳手：修路燈）
  wrench:  { name: '扳手',     type: 'tool', value: 60, q: 1, desc: '放在背包裡，就能修理會冒電光的故障路燈。用了不會消失。' },
  bp_s:    { name: '小背包',   type: 'pack', value: 300 },
  bp_m:    { name: '中背包',   type: 'pack', value: 900 },
  bp_l:    { name: '大背包',   type: 'pack', value: 2000 },
};
// 格子裡顯示的圖示（之後可以換成自己畫的像素圖）
const ICON = { pistol: '🔫', pistol_b: '🔫', smg: '🔫', shotgun: '🔫', rifle: '🔫', ammo_p: '🔸', ammo_s: '🔴', ammo_r: '🔶', bandage: '🩹', medkit: '⛑️',
  can: '🥫', battery: '🔋', parts: '⚙️', meds: '💊', watch: '⌚', drive: '💾', gold: '🪙', radio: '📻', shard: '💎',
  grenade: '💣', flash: '💥', banana: '🍌', bp_s: '🎒', bp_m: '🎒', bp_l: '🎒', barmap: '🗺️', wrench: '🔧' };
// ---- 像素圖示（自己畫的）：槍、子彈、背包、急救包。其他道具還是用上面的 emoji ----
// 每個圖示畫在 24×20 的小畫布上（槍口朝右），畫完自動加一圈深色外框，存成圖片重複使用
const PIX_DRAW = {
  pistol_b: P => {                                     // 基本手槍：灰色小手槍，有鏽斑
    P(7, 7, 12, 3, '#8a8f96'); P(7, 7, 12, 1, '#b4b9c0'); P(18, 8, 1, 1, '#3a3d42');
    P(8, 10, 10, 1, '#6e737a'); P(8, 11, 4, 6, '#5e544a'); P(8, 11, 1, 6, '#7a6e60');
    P(12, 11, 3, 1, '#6e737a'); P(14, 12, 1, 1, '#6e737a');
    P(10, 8, 1, 1, '#8a5a3a'); P(15, 9, 2, 1, '#8a5a3a'); P(9, 14, 1, 1, '#7a4a2a');
  },
  pistol: P => {                                       // 手槍：黑色、比較大
    P(5, 6, 15, 3, '#3e434b'); P(5, 6, 15, 1, '#6a717c'); P(18, 5, 1, 1, '#6a717c'); P(19, 7, 1, 1, '#16181b');
    P(6, 9, 13, 1, '#30343a'); P(6, 10, 5, 7, '#26292e'); P(6, 10, 1, 7, '#3a3e45');
    for (let y = 11; y < 16; y += 2) P(7, y, 3, 1, '#3a3e45');
    P(11, 10, 4, 1, '#30343a'); P(14, 11, 1, 2, '#30343a');
  },
  smg: P => {                                          // 衝鋒槍：短槍管、直的長彈匣、細槍托
    P(5, 7, 14, 4, '#3a3e45'); P(5, 7, 14, 1, '#646a74'); P(19, 8, 4, 1, '#2a2d32');
    P(11, 11, 3, 8, '#2a2d32'); P(11, 11, 1, 8, '#3e424a');
    P(7, 11, 3, 5, '#26292e'); P(1, 8, 4, 1, '#4a4f57'); P(1, 8, 1, 4, '#4a4f57'); P(1, 11, 4, 1, '#4a4f57');
  },
  shotgun: P => {                                      // 霰彈槍：長槍管、木頭槍托和護木
    P(6, 7, 18, 1, '#3a3e45'); P(10, 8, 12, 1, '#2a2d32'); P(5, 7, 5, 3, '#3a3e45'); P(5, 7, 5, 1, '#5a606a');
    P(13, 8, 5, 2, '#8a5a30'); P(13, 8, 5, 1, '#a8743e');
    P(0, 9, 5, 3, '#7a4e28'); P(2, 8, 3, 1, '#7a4e28'); P(0, 9, 5, 1, '#94633a'); P(4, 10, 2, 3, '#6a4220');
  },
  rifle: P => {                                        // 突擊步槍：長槍管、彎彈匣、槍托、瞄準鏡
    P(17, 8, 7, 1, '#2a2d32'); P(6, 7, 11, 4, '#4a5040'); P(6, 7, 11, 1, '#6a7258');
    P(11, 11, 3, 2, '#2a2d32'); P(12, 13, 3, 2, '#2a2d32'); P(13, 15, 3, 2, '#2a2d32');
    P(8, 11, 2, 4, '#30342c'); P(0, 7, 6, 4, '#3a3e45'); P(0, 7, 6, 1, '#5a606a');
    P(8, 4, 7, 2, '#1e2024'); P(14, 4, 1, 2, '#5a9ad0'); P(10, 6, 1, 1, '#1e2024'); P(12, 6, 1, 1, '#1e2024');
  },
  ammo_p: P => {                                       // 手槍彈：3 顆短短的圓頭黃銅子彈
    for (const x of [5, 10, 15]) {
      P(x + 1, 7, 1, 1, '#b87333'); P(x, 8, 3, 2, '#b87333');
      P(x, 10, 3, 5, '#c9a040'); P(x, 10, 1, 5, '#e8c870'); P(x, 15, 3, 1, '#8a6a20');
    }
  },
  ammo_s: P => {                                       // 霰彈：2 顆紅色彈殼＋黃銅底座
    for (const x of [6, 13]) {
      P(x, 5, 4, 8, '#b8342a'); P(x, 5, 1, 8, '#e0584a'); P(x, 5, 4, 1, '#8a2018');
      P(x, 13, 4, 3, '#c9a040'); P(x, 13, 1, 3, '#e8c870'); P(x, 16, 4, 1, '#8a6a20');
    }
  },
  ammo_r: P => {                                       // 步槍彈：3 顆細長的尖頭子彈
    for (const x of [5, 10, 15]) {
      P(x + 1, 3, 1, 2, '#b87333'); P(x, 5, 3, 3, '#b87333');
      P(x, 8, 3, 8, '#c9a040'); P(x, 8, 1, 8, '#e8c870'); P(x, 16, 3, 1, '#8a6a20');
    }
  },
  bp_s: P => {                                         // 小背包：咖啡色小腰包＋腰帶
    P(2, 11, 20, 2, '#4a3a28'); P(7, 9, 10, 7, '#7a5a38'); P(7, 9, 10, 2, '#5e4428');
    P(7, 11, 1, 5, '#94704a'); P(11, 12, 2, 2, '#c9a040');
  },
  bp_m: P => {                                         // 中背包：綠色後背包，有側袋、前袋
    P(6, 5, 12, 13, '#4a6a3a'); P(6, 5, 12, 4, '#3a5a2e'); P(6, 5, 1, 13, '#5e8048');
    P(4, 11, 2, 6, '#3e5a30'); P(18, 11, 2, 6, '#3e5a30'); P(8, 11, 8, 5, '#3e5a30');
    P(11, 8, 2, 2, '#c9a040'); P(8, 11, 8, 1, '#2e4624');
  },
  bp_l: P => {                                         // 大背包：深藍色登山包，高、上面綁睡袋捲
    P(4, 0, 16, 3, '#8a7a50'); P(4, 0, 16, 1, '#a8966a'); P(7, 0, 1, 3, '#4a3a28'); P(16, 0, 1, 3, '#4a3a28');
    P(5, 3, 14, 16, '#2e4a6a'); P(5, 3, 14, 3, '#24405e'); P(5, 3, 1, 16, '#3e5e82');
    P(3, 9, 2, 8, '#24405e'); P(19, 9, 2, 8, '#24405e'); P(8, 10, 8, 6, '#24405e'); P(8, 10, 8, 1, '#1a3048');
    P(11, 6, 2, 2, '#c9a040');
  },
  coin: P => {                                         // 金幣：一疊金色硬幣＋旁邊兩枚
    for (let k = 0; k < 4; k++) { P(5, 13 - k * 3, 9, 3, '#b8901e'); P(5, 13 - k * 3, 9, 1, '#f0d060'); P(6, 14 - k * 3, 1, 1, '#ffe890'); }
    P(15, 10, 6, 6, '#c9a030'); P(16, 11, 4, 4, '#f0d060'); P(17, 12, 1, 2, '#a07818');
    P(13, 15, 5, 3, '#b8901e'); P(13, 15, 5, 1, '#f0d060');
  },
  medkit: P => {                                       // 急救包：白色箱子、紅十字、提把
    P(9, 4, 6, 1, '#5a5e66'); P(9, 4, 1, 3, '#5a5e66'); P(14, 4, 1, 3, '#5a5e66');
    P(4, 7, 16, 11, '#e8e4dc'); P(4, 7, 16, 1, '#ffffff'); P(4, 17, 16, 1, '#b8b4ac');
    P(10, 9, 4, 7, '#d03030'); P(8, 11, 8, 3, '#d03030');
  },
};
const PIX = {};                                        // id → 圖片網址（data URL）
for (const id in PIX_DRAW) {
  const c = document.createElement('canvas'); c.width = 24; c.height = 20;
  const g = c.getContext('2d');
  PIX_DRAW[id]((x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); });
  // 外框：透明但旁邊有顏色的像素 → 塗成深色，讓圖示在深色格子上也看得清楚
  const img = g.getImageData(0, 0, 24, 20), d = img.data, a = i => d[i * 4 + 3] > 0, out = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) {
    const i = y * 24 + x; if (a(i)) continue;
    if ((x > 0 && a(i - 1)) || (x < 23 && a(i + 1)) || (y > 0 && a(i - 24)) || (y < 19 && a(i + 24))) out.push(i);
  }
  for (const i of out) { d[i * 4] = 12; d[i * 4 + 1] = 12; d[i * 4 + 2] = 16; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  PIX[id] = c.toDataURL();
}
// 圖示的 HTML：有像素圖就用像素圖，沒有就用 emoji
// draggable="false"：圖片不能被瀏覽器「拖走」（不然會搶走遊戲自己的拖曳，放開滑鼠的訊號收不到）
const iconHTML = id => PIX[id] ? `<img class="pix" src="${PIX[id]}" alt="" draggable="false">` : ICON[id];
const PACK_SIZE = { bp_s: 'S', bp_m: 'M', bp_l: 'L' };
const TYPE_NAME = { money: '金錢', weapon: '武器', ammo: '彈藥', med: '醫療品', loot: '戰利品', quest: '任務物品', throw: '投擲物', pack: '背包' };
// 投擲物數值：fuse 落地後幾秒生效、radius 範圍、dmg 傷害、dur 閃光時間、stun 滑倒時間
const THROWS = { grenade: { fuse: 1.3, radius: 46, dmg: 90 }, flash: { fuse: .6, radius: 80, dur: 4 }, banana: { stun: 2.5 } };

// 天賦：全部都是被動加成
const TALENTS = {
  aim:     { name: '穩定射擊', desc: '射擊散布 -8%', max: 5 },
  reload:  { name: '快速換彈', desc: '換彈時間 -8%', max: 5 },
  grenade: { name: '爆破專家', desc: '投擲物威力、效果時間 +15%', max: 3 },
  hp:      { name: '強健體魄', desc: '最大血量 +10', max: 5 },
  stam:    { name: '耐力訓練', desc: '耐力消耗 -8%', max: 5 },
  heal:    { name: '急救知識', desc: '治療時間 -15%', max: 3 },
  search:  { name: '眼明手快', desc: '搜索速度 +12%', max: 5 },
  extract: { name: '撤離老手', desc: '撤離等待時間 -0.6 秒', max: 3 },
  trade:   { name: '討價還價', desc: '賣出價格 +5%', max: 4 },
};
const TALENT_TREES = [{ name: '🔫 戰鬥', list: ['aim', 'reload', 'grenade'] }, { name: '🏃 生存', list: ['hp', 'stam', 'heal'] },
                      { name: '🔍 搜刮', list: ['search', 'extract', 'trade'] }];
const TL = k => save.talents[k] || 0;                       // 某個天賦點了幾級
// 等級：從 lv 升到 lv+1 需要的經驗值
const MAX_LV = 20, xpNeed = lv => 100 + (lv - 1) * 60;
function levelInfo(xp) {
  let lv = 1;
  while (lv < MAX_LV && xp >= xpNeed(lv)) { xp -= xpNeed(lv); lv++; }
  return { lv, cur: xp, need: lv < MAX_LV ? xpNeed(lv) : 0 };
}
const talentSpent = () => Object.values(save.talents).reduce((a, b) => a + b, 0);
const talentPoints = () => levelInfo(save.xp).lv - 1 - talentSpent();

// 武器數值：dmg 傷害、rate 射擊間隔(秒)、mag 彈匣、reload 換彈時間、spread 散布(越大越不準)
//          speed 子彈速度、pellets 一次射出幾顆(霰彈)、ammo 使用的子彈、auto 是否可連射
const WEAPONS = {
  pistol:  { dmg: 20, rate: 0.25, mag: 12, reload: 1.2, spread: 0.04, speed: 380, pellets: 1, ammo: 'ammo_p', auto: false, life: 0.7 },
  smg:     { dmg: 12, rate: 0.08, mag: 30, reload: 1.8, spread: 0.11, speed: 380, pellets: 1, ammo: 'ammo_p', auto: true,  life: 0.6 },
  pistol_b:{ dmg: 16, rate: 0.3,  mag: 8,  reload: 1.4, spread: 0.06, speed: 360, pellets: 1, ammo: 'ammo_p', auto: false, life: 0.65 },
  // single: true → 一發一發裝填（reload 是「每一發」的時間），裝到一半可以開槍中斷
  shotgun: { dmg: 12, rate: 0.75, mag: 6,  reload: 0.45, single: true, spread: 0.22, speed: 340, pellets: 7, ammo: 'ammo_s', auto: false, life: 0.4 },
  rifle:   { dmg: 30, rate: 0.12, mag: 30, reload: 2.2, spread: 0.05, speed: 460, pellets: 1, ammo: 'ammo_r', auto: true,  life: 0.8 },
};
// 右鍵瞄準：mul＝瞄準到底時散布剩幾成、time＝要花幾秒才縮到最小；kick＝每一槍的後座力（準心彈開多少）
//           maxKick＝後座力最多累積到多少
// 遠距離的槍（步槍）縮得最小，但最慢；霰彈槍縮不太小（彈丸本來就會散開）
const ADS = { pistol_b: { mul: .60, time: .25, kick: .018, maxKick: .10 }, pistol: { mul: .55, time: .25, kick: .016, maxKick: .10 },
              smg:      { mul: .65, time: .30, kick: .013, maxKick: .11 }, shotgun: { mul: .75, time: .30, kick: .05, maxKick: .10 },
              rifle:    { mul: .35, time: .60, kick: .010, maxKick: .06 } };
// 後座力收回：停火 RECOIL_WAIT 秒後才開始收回，每秒收回 RECOIL_BACK
// （連射的槍開槍間隔比等待時間短 → 按住連射時準心只會越來越大，要鬆開左鍵等它聚焦）
const RECOIL_WAIT = .15, RECOIL_BACK = .3;
// 準心後座力（位置）：開槍後準心被往「遠離角色」的方向推出去，也會往左右偏一點；停火後慢慢縮回滑鼠的位置
//   [往外推幾像素, 往旁邊偏幾像素]；瞄準時（右鍵）後座力 ×0.7
//   連續開槍會一直累積（越飄越遠，最多 KICK_MAX 像素）→ 子彈也是朝準心射出去，所以會影響命中和爆擊
const KICK = { pistol_b: [7, 3], pistol: [6, 2.5], smg: [3.5, 2.2], shotgun: [14, 4], rifle: [5, 2] };
const KICK_ADS = .7, KICK_MAX = 50, KICK_WAIT = .1, KICK_BACK = 6;   // 停火 KICK_WAIT 秒後開始縮回，KICK_BACK 越大縮越快
// 爆擊：開槍那一刻準心在敵人身上（而且看得到）→ 打中「那個敵人」的子彈傷害 ×1.2
const CRIT_MUL = 1.2;
// 所有子彈（玩家、怪物）的飛行速度 ×1.3；存在時間 ÷1.3 → 射程不變，只是比較快到
const BULLET_SPEED = 1.3;
for (const k in ADS) WEAPONS[k].ads = ADS[k];

// 敵人種類（原創怪物：果凍＋晶體）。程式裡的代號沿用原本的（dog、raider、heavy、riot），任務、存檔不用改
//   hp 血量、speed 速度、view 視野距離、keep 喜歡保持的距離、acc 準度(越小越準)
//   react 看到你多久後開火、burst 一次連開幾發、melee 近戰傷害；body 身體顏色
const ENEMY = {
  raider: { name: '手槍浣熊',   hp: 60,  speed: 40, r: 6, body: '#9a5ad0', view: 170, weapon: 'pistol', keep: 90,  acc: 0.13, react: 0.55, burst: 2, dmgMul: 0.5, spit: 230 },   // spit：子彈速度（第 258 項：150→230）
  // 小混混浣熊（低階）：要靠近到 atk 像素內才會攻擊；每次開槍前有 wind 秒的前搖（站著瞄準）；
  // 一次開 1 發、間隔 gap 秒、子彈比較慢（spit，看得到也閃得掉；第 258 項：120→180）；比較快放棄追（giveUp 秒）、只被 hear 像素內的槍聲吸引
  spitlow: { name: '小混混浣熊', hp: 40, speed: 34, r: 5, body: '#d89ae8', view: 170, weapon: 'pistol', keep: 80, acc: 0.15, react: 0.2, burst: 1, dmgMul: 0.5,
             atk: 110, wind: 1.0, gap: [1.6, 2.6], spit: 180, giveUp: 2, hear: 150 },
  dog:    { name: '軍刀浣熊',   hp: 35,  speed: 88, r: 5, body: '#b8e04a', view: 150, melee: 9 },
  heavy:  { name: '重裝浣熊',   hp: 160, speed: 32, r: 8, body: '#4a8ad0', view: 200, weapon: 'shotgun', keep: 110, acc: 0.09, react: 0.4, burst: 1, dmgMul: 0.45 },
  // 鎮暴浣熊：防暴盾只擋正面（armor 護甲要先打光才扣血）；第 250 項：靠近後用霰彈槍（blast）
  //   blast：range 射程、pellets 幾顆、spread 左右散開的角度、dmg 每顆傷害、wind 開槍前停下來瞄準幾秒（閃白預警）、rest 開完一槍後等幾秒
  riot:   { name: '鎮暴浣熊',   hp: 100, armor: 120, speed: 32, r: 7, body: '#3aa86a', view: 170, react: 0.4,
            blast: { range: 70, pellets: 5, spread: .3, dmg: 5, wind: .4, rest: 2.7 } },
};
// 擊殺獎勵（第 3 步從 killEnemy 搬過來，數字沒改）
//   xp：經驗值
//   drops：殘骸裡的東西，依序判斷每一筆：
//     p 機率（沒寫＝一定掉）、id 物品、pick 從清單抽一種 [[物品, 權重], ...]、
//     n 數量範圍 [最少, 最多]（沒寫＝1 個）、times 抽幾次 [最少, 最多]（沒寫＝1 次）
//   coin：吞下去的金幣 [機率, 最少, 最多]（大隻的比較多）
//   怪物不會掉槍；第 248 項起也不再掉晶核碎片。新增敵人時，在這裡加一筆同名的資料。
const ENEMY_REWARDS = {
  raider:  { xp: 25, coin: [.5, 3, 10],                     // 吐彈凝膠
             drops: [{ p: .4, id: 'ammo_p', n: [6, 20] }, { p: .35, pick: [['can', 1], ['bandage', 1]] }, { p: .12, id: 'watch' }] },
  spitlow: { xp: 15, coin: [.3, 2, 6],                      // 小吐彈凝膠：掉得比較少、比較便宜
             drops: [{ p: .25, id: 'ammo_p', n: [4, 10] }, { p: .15, id: 'can' }] },
  dog:     { xp: 15, coin: [.2, 3, 6],                      // 跳跳凝膠：第 248 項起不掉東西（只有金幣）
             drops: [] },
  heavy:   { xp: 80, coin: [.7, 5, 15],                     // 巨型晶殼獸（20% 掉背包：中 7 成、大 3 成）
             drops: [{ p: .4, id: 'ammo_r', n: [10, 25] }, { p: .5, id: 'medkit' }, { p: .3, id: 'drive' },
                     { p: .35, id: 'grenade', n: [1, 2] }, { p: .2, pick: [['bp_m', 7], ['bp_l', 3]] }] },
  riot:    { xp: 70, coin: [.8, 8, 15],                     // 晶盾獸：一定掉 1～2 件高價戰利品，20% 掉中背包
             drops: [{ times: [1, 2], pick: [['watch', 45], ['drive', 35], ['gold', 20]] }, { p: .2, id: 'bp_m' }, { p: .3, id: 'medkit' }] },
};
// 盾牌擋得到的範圍：鎮暴警察面向的前方 120 度（左右各 60 度）
const SHIELD_HALF = 60 * Math.PI / 180;
// 腐蝕（原本晶盾獸的黏液；程式裡沿用 burn 這個名字）：每秒扣 4 點、持續 4 秒；再被噴到就重新計時（不疊加）
// 第 250 項：鎮暴浣熊改用霰彈槍後，目前沒有敵人會造成腐蝕；程式先留著，以後做毒、火焰類的敵人可以直接用
const BURN_DPS = 4, BURN_TIME = 4;

// 容器的掉落表：[物品, 權重, 數量範圍]
const LOOT = {
  // 第 141 項：貨車的貨櫃（後門開著的才能搜）：生活物資、零件比較多
  cargo:   [['can', 30], ['parts', 30], ['battery', 25], ['ammo_p', 10, [10, 30]], ['ammo_r', 6, [10, 20]], ['meds', 4], ['bp_m', 2], ['watch', 2]],
  // 補血物資（繃帶、急救包）的權重已經降低 80%
  crate:   [['ammo_p', 30, [10, 25]], ['ammo_s', 14, [4, 8]], ['ammo_r', 6, [10, 20]], ['parts', 25], ['battery', 20], ['can', 25], ['bandage', 2.4], ['smg', 2], ['shotgun', 2],
            ['grenade', 6], ['flash', 5], ['bp_s', 3], ['bp_m', 1]],
  cabinet: [['can', 25], ['bandage', 4.4], ['medkit', 1.2], ['meds', 16], ['battery', 15], ['watch', 8], ['drive', 5], ['banana', 10], ['flash', 3]],
  safe:    [['gold', 25], ['watch', 40], ['drive', 40], ['medkit', 3], ['bp_m', 8], ['bp_l', 3], ['grenade', 10]],
  // 小鎮各種建築專屬的容器：去不同地方找不同東西
  shelf:   [['can', 30], ['battery', 22], ['banana', 14], ['bandage', 3], ['parts', 8], ['meds', 6]],   // 超市貨架
  register:[['watch', 20], ['battery', 20], ['can', 10], ['drive', 4]],                                // 超市收銀台
  desk:    [['battery', 25], ['drive', 10], ['can', 10], ['parts', 12], ['flash', 3], ['barmap', 2]],   // 辦公桌（第 173 項：很少見的封鎖區手繪地圖）
  filing:  [['drive', 25], ['watch', 12], ['battery', 20], ['parts', 15]],                             // 檔案櫃
  fridge:  [['can', 35], ['banana', 20], ['meds', 8], ['bandage', 2]],                                 // 民房冰箱
  // 軍用物資箱（鎮暴警察守著）：大多是高價戰利品、步槍彈、急救包，偶爾有武器
  milcrate:[['gold', 12], ['watch', 25], ['drive', 25], ['ammo_r', 20, [15, 30]], ['medkit', 14], ['grenade', 10], ['rifle', 3], ['shotgun', 4], ['bp_m', 4]],
  // 第 158 項：廢棄大倉庫——工具箱（機械零件、電池為主）、倉庫裡的木箱（機械零件的機率是一般木箱的 2.5 倍）
  toolbox: [['parts', 50], ['battery', 28], ['can', 4], ['flash', 2], ['grenade', 2], ['wrench', 6]],   // 第 217 項：扳手
  // 第 157 項：警察局——槍械櫃（一定有彈藥，約 35% 有一把槍，見 rollLoot）、證物箱（什麼都有一點）、個人置物櫃（宿舍）
  gunlocker: [['ammo_p', 30, [15, 40]], ['ammo_s', 20, [6, 14]], ['ammo_r', 16, [15, 40]], ['grenade', 8], ['flash', 8], ['bp_m', 2]],
  evidence:  [['watch', 22], ['gold', 3], ['drive', 10], ['ammo_p', 18, [8, 20]], ['ammo_s', 8, [4, 8]], ['parts', 14], ['battery', 10], ['pistol', 4], ['meds', 6], ['barmap', 4]],
  locker:    [['ammo_p', 26, [10, 25]], ['ammo_s', 14, [4, 10]], ['meds', 14], ['bandage', 4], ['can', 10], ['watch', 8], ['bp_s', 5], ['bp_m', 2], ['pistol', 5], ['flash', 4]],
  wcrate:  [['ammo_p', 22, [10, 25]], ['ammo_s', 10, [4, 8]], ['ammo_r', 5, [10, 20]], ['parts', 62], ['battery', 24], ['can', 18], ['bandage', 2], ['smg', 1.5], ['shotgun', 1.5],
            ['grenade', 4], ['flash', 4], ['bp_s', 3], ['bp_m', 1]],
};
// 金幣：加進各種容器的掉落表 [權重, 數量範圍]。一般箱子、櫃子 5～30 枚；收銀台、保險箱、軍用物資箱 30～120 枚
for (const [k, w, a, b] of [['crate', 15, 5, 30], ['cabinet', 15, 5, 30], ['desk', 12, 5, 30], ['filing', 8, 5, 30], ['shelf', 6, 5, 20],
                            ['fridge', 4, 5, 15], ['register', 40, 30, 120], ['safe', 30, 30, 120], ['milcrate', 15, 30, 120], ['toolbox', 8, 5, 20], ['wcrate', 12, 5, 30], ['evidence', 14, 10, 50], ['locker', 12, 5, 30]]) LOOT[k].push(['coin', w, [a, b]]);
// 每種容器抽幾次掉落表 [最少, 最多]（第 3 步從 rollLoot 搬過來，數字沒改）；沒列出的容器用 default
// （同一種東西抽到兩次會疊在一起，所以實際格數可能比較少）
const LOOT_COUNT = { default: [0, 3], safe: [2, 4], milcrate: [3, 5], shelf: [1, 3], cargo: [2, 4], gunlocker: [1, 3], evidence: [1, 3], locker: [1, 2] };
const CONTAINER_NAME = { crate: '木箱', cabinet: '櫃子', safe: '保險箱', body: '屍體', pile: '地上的物品', supply: '補給箱',
  shelf: '貨架上的箱子', register: '收銀台', desk: '辦公桌', filing: '檔案櫃', fridge: '冰箱', milcrate: '軍用物資箱', cargo: '貨車貨櫃',
  toolbox: '工具箱', wcrate: '倉庫木箱', gunlocker: '槍械櫃', evidence: '證物箱', locker: '個人置物櫃' };

// 野外地圖（id：給任務等資料指定地圖用的名稱，第 4 步；已經用到的 id 不要改）
const MAPS = [
  // 地圖改成正方形、面積變大（小鎮約 +45%、林場約 +30%）→ 遊蕩的怪物、時間跟著增加
  { id: 'town', name: '廢棄小鎮', desc: '房屋多、敵人較少。適合新手熟悉操作。可以從地下室出口原路返回。', theme: 'town',
    enemies: { raider: 13, dog: 7 } },   // 另外超市、辦公室、公園、加油站、二樓還有固定守衛
  { id: 'forest', name: '北方林場', desc: '樹林擋住視線。中央營地有重裝浣熊和保險箱。', theme: 'forest',
    enemies: { raider: 13, dog: 12 } },
  { id: 'map3', name: '？？？', desc: '尚未開放（第三張地圖）', locked: true },
];

// 商店：[物品, 數量, 價格, 需要的工作台等級]
const SHOP = [['pistol', 1, 300, 0], ['smg', 1, 900, 0], ['shotgun', 1, 1000, 0], ['ammo_p', 30, 90, 0], ['ammo_s', 12, 100, 0],
              ['bandage', 1, 60, 0], ['banana', 2, 40, 0], ['grenade', 1, 180, 0], ['flash', 1, 140, 0], ['bp_s', 1, 450, 0], ['wrench', 1, 150, 0],
              ['ammo_r', 30, 220, 1], ['medkit', 1, 240, 1], ['rifle', 1, 3200, 2]];

// 藏身處設施：每一級升級要花的錢和材料（材料從倉庫扣）
const FACILITIES = {
  gym:  { name: '🏋️ 健身器材', info: lv => `耐力上限 ${150 + lv * 25}、回復 +${lv * 25}%`,
          levels: [{ money: 400, items: [['can', 3], ['parts', 2]] }, { money: 1200, items: [['parts', 4], ['battery', 3]] }] },
  med:  { name: '⛑️ 醫療站', info: lv => `最大血量 ${100 + lv * 20}`,
          levels: [{ money: 500, items: [['bandage', 3], ['meds', 1]] }, { money: 1500, items: [['meds', 3], ['medkit', 1]] }] },
  work: { name: '🔧 工作台', info: lv => ['商店：基本商品', '商店：+步槍彈、急救包', '商店：+突擊步槍'][lv],
          levels: [{ money: 600, items: [['parts', 3]] }, { money: 2000, items: [['parts', 5], ['battery', 4], ['drive', 1]] }] },
};

// 任務鏈：一次一個，全部完成就能逃離這個地區
// type：extract 撤離次數 / kill 擊殺 / deliver 交付物品
// id：存檔用的名稱（第 4 步）。存檔記的是 id，所以可以在中間插入新任務；**已經發布的任務 id 不要改**
// map：限定地圖（填 MAPS 的 id）
// unlock（第 213 項）：完成這個任務後開放的東西（藏身處設備的 id：shop／range／lab／printer，或地圖的 id：forest）
//   沒有任何任務寫到的東西，一開始就開放；規則在 03b_quests.js 的 lockTask
const TASKS = [
  // npc（第 214 項）：這個任務要把東西拿去給門口的浣熊（不是在 CRT 螢幕交）
  { id: 'first_raid', name: '救援浣熊', desc: '門口倒著一隻受傷的浣熊。出去找抗生素帶回來救他（櫃子、冰箱、置物櫃裡比較常有）。', type: 'deliver', items: [['meds', 1]], npc: true, reward: {}, unlock: ['shop'] },
  // killExtract：累積消滅 n 隻怪物（任何地圖、可以分好幾場；死掉的那場打的也算），達成後再成功撤離一次
  { id: 'first_hunt', name: '初次獵殺', desc: '消滅 10 隻怪物（任何地圖，可以分好幾場累積），然後活著撤離一次。', type: 'killExtract', n: 10, reward: { money: 300 }, unlock: ['range'] },
  // 第 216 項：零件需求提前到清除威脅前面（3D 列印機早一點開放）；「物資收集」拿掉
  // type: 'wip'（第 218 項）：任務內容還在製作中，先佔好位置——找浣熊可以直接跳過（照樣開放 unlock 寫的東西）。功能做好後改成真正的 type
  // 第 246 項：零件需求移到修復路燈前面（第 3 個任務）
  { id: 'parts', name: '零件需求', desc: '要修理發電機。交付機械零件和電池。', type: 'deliver', items: [['parts', 3], ['battery', 2]], reward: { money: 600 }, unlock: ['printer'] },
  // repairExtract（第 219 項）：用扳手修好 n 盞故障路燈（可以分好幾場累積），達成後再成功撤離一次；完成後小鎮的路燈變亮（見 06_raid.js 的 setupTownLamps）
  // 待規劃（企劃 2026-12-14）：修復路燈之後可以加「設施零件」當獎勵（拿來蓋／升級避難所設施）。要給什麼零件還沒決定，目前 reward 先空著
  { id: 'fix_lamps', name: '修復路燈', desc: '背包裡帶著扳手到廢棄小鎮，在冒電光的故障路燈旁邊按住 E 修理。修好 5 盞，然後活著撤離。', type: 'repairExtract', n: 5, note: '小鎮的路燈變亮', reward: {} },
  { id: 'clear_dogs', name: '清除威脅', desc: '野外的軍刀浣熊越來越多。消滅 4 隻軍刀浣熊（任何地圖）。', type: 'kill', target: 'dog', n: 4, reward: { money: 500 }, unlock: ['lab'] },
  // visitExtract（第 221 項）：走進 places 列的每個地方（可以分好幾場，進度會留著），全部去過再成功撤離一次
  //   prog 用「位元」記哪幾個去過了（第 1 個＝1、第 2 個＝2、第 3 個＝4）；任務進行中，槍械室的槍械櫃一定有一把好槍（見 06_raid.js 的 setupPolice）
  { id: 'police', name: '探索警察局', desc: '到廢棄小鎮的警察局，走進槍械室、證物室和地下室的拘留室看看，然後活著撤離。可以分好幾趟完成。', type: 'visitExtract',
    places: [['armory', '槍械室'], ['evidence', '證物室'], ['cells', '地下室拘留室']], note: '槍械室裡一定有一把好槍', reward: {} },
  // where（第 222 項）：只算守在那裡的怪物（warehouse＝廢棄大倉庫裡的巨型晶殼獸；被引到外面才打倒也算，見 06_raid.js 的 setupWarehouseBoss）
  { id: 'warehouse_boss', name: '清除倉庫菁英', desc: '打倒守在廢棄小鎮大倉庫裡的重裝浣熊（倉庫菁英）。', type: 'kill', target: 'heavy', where: 'warehouse', map: 'town', n: 1, reward: {}, unlock: ['forest'] },   // 第一章的最後一關：打贏才開放北方林場
  // ---- 第二章：北方林場 ----
  { id: 'scout_camp', name: '營地偵查', desc: '在北方林場消滅 1 隻重裝浣熊。', type: 'kill', target: 'heavy', map: 'forest', n: 1, reward: { money: 800, items: [['ammo_r', 60]] } },
  { id: 'lost_radio', name: '失落的無線電', desc: '北方林場營地中央的保險箱裡有一台軍用無線電。把它帶回來。', type: 'deliver', items: [['radio', 1]], reward: { money: 500 } },
  { id: 'call_heli', name: '呼叫撤離直升機', desc: '修好無線電就能呼叫直升機，逃離這個地區！需要加密硬碟、電池和一根金條（付給飛行員）。', type: 'deliver', items: [['drive', 1], ['battery', 4], ['gold', 1]], final: true },
];
const curTask = () => TASKS.find(t => t.id === save.task.id);   // 目前的任務（全部完成時是 undefined）
// 第 216 項：拿掉的任務 → 舊存檔停在那裡時，改接哪一個任務（進度歸零）
const REMOVED_TASKS = { supplies: 'parts' };
// 第 216 項：章節（一張地圖一章）。from＝這一章的第一個任務
const CHAPTERS = [{ name: '第一章：廢棄小鎮', from: 'first_raid' }, { name: '第二章：北方林場', from: 'scout_camp' }];
// 第 215 項：浣熊交代任務時說的話（用任務的 id 對應；沒寫的任務就直接念任務說明）
const TASK_TALK = {
  first_hunt: ['外面那些拿刀拿槍的浣熊越來越多了，你得先練練身手。', '去打倒 10 隻，然後活著回來。分好幾趟也沒關係。', '你回來之前，我把通往靶場的那堆雜物清一清。'],
  fix_lamps:  ['晚上外面一片漆黑，很多路燈都壞了，有的還在冒電光。', '帶把扳手去小鎮，修好 5 盞冒電光的路燈，然後活著回來。', '扳手可以跟我買，倉庫的工具箱裡偶爾也撿得到。', '路燈亮了，晚上出門會安全很多。'],
  clear_dogs: ['軍刀浣熊在附近亂竄，晚上吵得我睡不著。', '去打倒 4 隻，讓附近安靜一點。'],
  police:     ['警察局裡也許還留著武器和線索。', '去槍械室、證物室，還有地下室的拘留室看看，然後活著回來。'],
  warehouse_boss: ['小鎮的大倉庫裡，住著一隻重裝浣熊。', '打倒牠，就證明你準備好往北走了。', '把牠引出倉庫再打倒也算數，別硬碰硬。'],
  parts:      ['發電機壞了，沒電什麼都做不了。', '帶 3 個機械零件和 2 顆電池回來，我來修。', '修好了，角落那台 3D 列印機也能動了。'],
  scout_camp: ['北方林場有個營地，聽說有一隻重裝浣熊守在那裡。', '去把牠解決掉，我們才能靠近營地。'],
  lost_radio: ['營地中央的保險箱裡，有一台軍用無線電。', '把它帶回來，我們就有機會聯絡外面的人。'],
  call_heli:  ['無線電能用了！只要呼叫直升機，我們就能離開這裡。', '還需要一顆加密硬碟、4 顆電池，和一根金條付給飛行員。'],
};
// 完成任務、浣熊做好東西時說的話（unlock 的 key 對應）
const BUILT_TALK = { range: '通往靶場的路清出來了，去試試你的槍吧。', lab: '藥水研究台搭好了，有空來研究看看。',
  printer: '發電機修好了，3D 列印機也動起來了！', forest: '往北方林場的路可以走了。' };

