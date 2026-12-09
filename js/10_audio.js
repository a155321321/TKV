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
// 軍刀浣熊發現玩家（第 250 項）：拔刀的「鏘」——一小段金屬摩擦聲＋兩個清脆的高音（有左右方向）
function sfxDrawSaber(e) {
  if (!AC) return;
  const out = spatial(e, 300), t0 = AC.currentTime;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 3000;
  g.gain.setValueAtTime(.3, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .15);
  s.connect(f).connect(g).connect(out); s.start(t0);
  for (const fr of [2200, 3310]) {
    const o = AC.createOscillator(), g2 = AC.createGain();
    o.type = 'triangle'; o.frequency.value = fr;
    g2.gain.setValueAtTime(.0001, t0 + .03); g2.gain.exponentialRampToValueAtTime(.1, t0 + .04); g2.gain.exponentialRampToValueAtTime(.001, t0 + .45);
    o.connect(g2).connect(out); o.start(t0 + .03); o.stop(t0 + .46);
  }
}
// 軍刀浣熊跑過來：「噠」的腳步聲，越近越大聲、越急促
function sfxSteps(e) {
  if (!AC) return;
  const out = spatial(e, 170), t0 = AC.currentTime;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = .7; f.type = 'lowpass'; f.frequency.value = 600;
  g.gain.setValueAtTime(.6, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .07);
  s.connect(f).connect(g).connect(out); s.start(t0);
}
// 軍刀揮下去：「咻」的破風聲（音高從低滑到高）
function sfxSwish(e) {
  if (!AC) return;
  const out = spatial(e, 220), t0 = AC.currentTime;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = .9; f.type = 'bandpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(900, t0); f.frequency.exponentialRampToValueAtTime(4000, t0 + .12);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.5, t0 + .03); g.gain.exponentialRampToValueAtTime(.001, t0 + .14);
  s.connect(f).connect(g).connect(out); s.start(t0);
}
function beep(freq, dur, vol = .08, type = 'square') {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}

