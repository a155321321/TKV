'use strict';
// ===== 音效（用程式即時產生，不需要音效檔） =====
let AC = null, noiseBuf = null;
function audio() {
  try {
    if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = AC.createBuffer(1, AC.sampleRate * .15, AC.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
}
function sfxShot(vol, rate = 1) {
  if (!AC) return;
  const s = AC.createBufferSource(), g = AC.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(AC.destination); s.start();
}
// 有方向的聲音：src 是發出聲音的東西，在角色左邊 → 左耳大聲、右邊 → 右耳大聲；越遠越小聲
function spatial(src, maxD = 220) {
  const dx = src.x - player.x, d = Math.hypot(dx, src.y - player.y);
  const g = AC.createGain(); g.gain.value = Math.max(0, 1 - d / maxD);
  const out = AC.createStereoPanner ? AC.createStereoPanner() : null;
  if (out) { out.pan.value = clamp(dx / 120, -1, 1); g.connect(out).connect(AC.destination); } else g.connect(AC.destination);
  return g;   // 把聲音接到這個節點
}
// 跳跳凝膠發現玩家：「啵啵」兩聲彈跳聲，音高快速往上滑（有左右方向）
function sfxBark(e) {
  if (!AC) return;
  const out = spatial(e, 300), t0 = AC.currentTime;
  for (const st of [0, .14]) {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t0 + st); o.frequency.exponentialRampToValueAtTime(620, t0 + st + .09);
    g.gain.setValueAtTime(.0001, t0 + st); g.gain.exponentialRampToValueAtTime(.4, t0 + st + .01); g.gain.exponentialRampToValueAtTime(.001, t0 + st + .11);
    o.connect(g).connect(out); o.start(t0 + st); o.stop(t0 + st + .12);
  }
}
// 跳跳凝膠靠近：「咕嚕」的冒泡聲，越近越大聲
function sfxGrowl(e) {
  if (!AC) return;
  const out = spatial(e, 170), t0 = AC.currentTime, dur = .22;
  const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = rr(140, 190);
  lfo.frequency.value = 22; lg.gain.value = 60; lfo.connect(lg).connect(o.frequency);   // 音高快速上下抖 → 聽起來像冒泡
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.3, t0 + .03); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  o.connect(g).connect(out); o.start(); lfo.start(); o.stop(t0 + dur); lfo.stop(t0 + dur);
}
function beep(freq, dur, vol = .08, type = 'square') {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}

