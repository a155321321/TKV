'use strict';
// ===== 地圖產生：邊緣的樹林帶（第 208 項，只有小鎮）=====
// 地圖最外面那圈牆（擋路用，畫成茂密的灌木叢，見 05_maprender.js）的內側，再種一帶樹林，看起來像小鎮被森林包圍，而不是被圍牆關起來。
//   樹林的深度每一段不一樣（1～4 格，一段 3～7 格之後才變），邊緣不是直線
//   不種在：馬路、人行道、停車場、加油站、菜園、公園步道；建築、家具、箱子、路燈上；門口附近；出生點、撤離點附近；倉庫貨場、警察局
//   樹林外緣偶爾再長幾叢灌木，讓交界不整齊
//   放在「清空與保證走得到」之前：之後那一步會把擠在一起的樹大多變成灌木，必要時也會砍出通道
MG.borderForest = function (G) {
  const { W, H, theme, get, set, zone, furn, containers, doors, lamps, spots, extracts, noBarrier, policeArea } = G;   // 用到的共用變數（見 ctx.js 和前面的步驟）
  if (theme !== 'town') return;
  const walk = n => { const o = []; let v = ri(1, 3); while (o.length < n) { v = clamp(v + ri(-1, 1), 1, 4); for (let r = ri(3, 7); r > 0 && o.length < n; r--) o.push(v); } return o; };
  const dT = walk(W), dB = walk(W), dL = walk(H), dR = walk(H);   // 上、下、左、右四邊每一格的樹林深度
  const lampAt = new Set(lamps.map(l => Math.floor(l.x / TILE) + ',' + Math.floor(l.y / TILE)));
  const boxAt = new Set(containers.map(c => c.tx + ',' + c.ty));
  const keep = [...spots, ...extracts.map(e => [e.tx, e.ty])];
  const nearKeep = (x, y) => keep.some(([sx, sy]) => Math.abs(x - sx) <= 5 && Math.abs(y - sy) <= 5);
  const nearDoorT = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (doors.has((x + dx) + ',' + (y + dy))) return true; return false; };
  const inBoxes = (x, y) => [...noBarrier, ...policeArea].some(([a, b, c, d]) => x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= d + 1);
  const NAT = new Set([2, 3, 7]);                                // 院子／空地、公園草地、工地泥土
  const free = (x, y) => { const i = y * W + x; return get(x, y) === T_G && NAT.has(zone[i]) && !furn[i] && !boxAt.has(x + ',' + y) && !lampAt.has(x + ',' + y) && !nearKeep(x, y) && !nearDoorT(x, y) && !inBoxes(x, y); };
  let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const kT = y, kB = H - 1 - y, kL = x, kR = W - 1 - x;        // 離四邊的牆幾格（1＝緊貼著牆）
    const inBand = kT <= dT[x] || kB <= dB[x] || kL <= dL[y] || kR <= dR[y];
    const fringe = !inBand && (kT === dT[x] + 1 || kB === dB[x] + 1 || kL === dL[y] + 1 || kR === dR[y] + 1);
    if (!inBand && !fringe) continue;
    if (!free(x, y)) continue;
    const k = Math.min(kT, kB, kL, kR);                          // 緊貼著牆那一排：大樹少一點（不然樹幹排成一直線，像行道樹）
    if (inBand && Math.random() < .88) { set(x, y, Math.random() < (k === 1 ? .35 : .75) ? T_TREE : T_BUSH); n++; }
    else if (fringe && Math.random() < .3) { set(x, y, T_BUSH); n++; }
  }
  G.borderTrees = n;                                             // 測試用
};
