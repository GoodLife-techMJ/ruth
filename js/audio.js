// 聲音：全部即時合成（和聲長音、風、水、鈴、低鳴、鳥叫），加上系統語音朗讀
let ac, master, music, sfx, rev, noiseBuf, pads = [], ambG = {}, chordT = 0, chordI = 0, mood = null;
export const sound = { on: true, voice: true, zh: null };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export function unlock() {
  if (ac) { ac.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
  music = ac.createGain(); sfx = ac.createGain(); music.gain.value = 0; sfx.gain.value = 0.9; const dry = ac.createGain(); dry.gain.value = 0.75; music.connect(dry); dry.connect(master); sfx.connect(master);
  const len = ac.sampleRate * 3.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  rev = ac.createConvolver(); rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.5; music.connect(rev); sfx.connect(rev); rev.connect(wet); wet.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const n = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < n.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; n[i] = b * 9; }
  const white = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), wd = white.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = (Math.random() * 2 - 1) * 0.5;
  for (const [k, f, q, t] of [['wind', 420, 0.8, 'bandpass'], ['water', 900, 0.5, 'lowpass'], ['rain', 1500, 0.4, 'bandpass'], ['roof', 420, 0.5, 'lowpass']]) { const s = ac.createBufferSource(); s.buffer = k === 'rain' || k === 'roof' ? white : noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = t; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(sfx); s.start(); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = k === 'wind' ? 0.09 : 0.16; lg.gain.value = f * 0.45; l.connect(lg); lg.connect(fl.frequency); l.start(); ambG[k] = g; }
  try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(); } catch (e) { }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { } // iOS 需要在點擊當下先開口一次
  apply(); if (mood) setMood(mood);
}
function apply() { if (!ac) return; const t = ac.currentTime; music.gain.linearRampToValueAtTime(sound.on ? 0.5 : 0, t + 0.6); sfx.gain.linearRampToValueAtTime(sound.on ? 0.9 : 0, t + 0.3); }
export function setSound(v) { sound.on = v; apply(); }

// 每一日一組和弦（MIDI）與環境音量
const MOODS = {
  void: { ch: [[26, 38, 45], [26, 38, 44]], wind: 0.5, water: 0.12, soft: 1, bell: 0 },
  light: { ch: [[38, 50, 57, 62, 66], [43, 50, 59, 62, 67], [45, 52, 57, 61, 69], [43, 50, 59, 66, 71]], wind: 0.1, water: 0.14, bell: 0.7 },
  sky: { ch: [[41, 53, 60, 64, 69], [43, 55, 62, 65, 71], [40, 52, 59, 64, 67], [45, 52, 60, 64, 72]], wind: 0.3, water: 0.16, bell: 0.4 },
  land: { ch: [[36, 48, 55, 60, 64], [41, 53, 57, 60, 65], [43, 50, 55, 62, 67], [45, 52, 57, 60, 64]], wind: 0.16, water: 0.18, bell: 0.5 },
  night: { ch: [[33, 45, 52, 59, 64], [41, 48, 57, 60, 64], [38, 50, 57, 60, 65], [40, 52, 55, 62, 67]], wind: 0.14, water: 0.05, bell: 0.9 },
  sea: { ch: [[38, 50, 57, 61, 66], [40, 52, 59, 64, 68], [45, 52, 57, 64, 73], [43, 50, 59, 62, 66]], wind: 0.12, water: 0.42, bell: 0.5 },
  rest: { ch: [[41, 53, 60, 65, 69], [36, 48, 55, 64, 67], [41, 53, 57, 64, 72], [43, 50, 59, 62, 67]], wind: 0.08, water: 0.06, bell: 0.3 },
  dust: { ch: [[38, 45, 50, 57], [36, 48, 55, 58], [41, 48, 53, 60], [38, 45, 53, 57]], wind: 0.42, water: 0.02, bell: 0.15 },
  eden: { ch: [[41, 53, 60, 64, 69], [38, 50, 57, 60, 65], [46, 53, 58, 62, 69], [36, 48, 55, 62, 64]], wind: 0.08, water: 0.12, bell: 0.75 },
  grief: { ch: [[38, 45, 50, 53], [34, 46, 50, 53], [36, 43, 51, 55], [33, 45, 52, 57]], wind: 0.3, water: 0.02, bell: 0.12 },
  city: { ch: [[38, 50, 57, 60, 64], [36, 48, 55, 59, 64], [43, 50, 58, 62, 65], [41, 53, 57, 60, 67]], wind: 0.12, water: 0.03, bell: 0.45 },
  // 洪水：外面的大雨、船艙裡隔著木板的雨聲、起伏的大水、雨後的寂靜
  rain: { ch: [[33, 45, 52, 57], [36, 43, 51, 55], [29, 41, 48, 56], [31, 43, 50, 55]], wind: 0.4, water: 0.2, rain: 0.42, bell: 0.08, soft: 1 },
  hold: { ch: [[41, 53, 57, 60, 65], [38, 50, 57, 60, 65], [46, 53, 58, 62, 65], [36, 48, 55, 60, 64]], wind: 0.08, water: 0.24, roof: 0.4, bell: 0.35 },
  flood: { ch: [[26, 38, 45, 50], [29, 41, 48, 53], [24, 36, 43, 51], [31, 38, 46, 50]], wind: 0.6, water: 0.7, rain: 0.34, bell: 0.05, soft: 1 },
  still: { ch: [[33, 45, 52, 59], [29, 41, 48, 57], [36, 43, 52, 59], [31, 43, 50, 57]], wind: 0.12, water: 0.3, bell: 0.2, soft: 1 },
  life: { ch: [[36, 48, 55, 64, 67], [33, 45, 52, 60, 67], [41, 53, 57, 64, 69], [43, 55, 59, 62, 67]], wind: 0.1, water: 0.08, bell: 0.6 },
};
export function setMood(m) { mood = m; if (!ac) return; const t = ac.currentTime, q = MOODS[m] || { wind: 0.06, water: 0.02 }; // 沒有指定就是一片安靜
  for (const k in ambG) ambG[k].gain.linearRampToValueAtTime((q[k] || 0) * 0.5, t + 2.5); chordT = 0; chordI = 0; }
export function musicTick() {
  if (!ac || !mood || ac.currentTime < chordT) return; const q = MOODS[mood], c = q.ch[chordI++ % q.ch.length], t = ac.currentTime + 0.05, D = q.soft ? 9 : 7; chordT = t + D - 0.6;
  c.forEach((m, i) => { for (const det of [-4, 4]) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = i === 0 ? 'triangle' : 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det + i; f.type = 'lowpass'; f.frequency.value = q.soft ? 260 : 560 + i * 90; const v = (i === 0 ? 0.16 : 0.05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 2.6); g.gain.linearRampToValueAtTime(v * 0.7, t + D - 1.6); g.gain.linearRampToValueAtTime(0, t + D + 1.6); o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + D + 1.8); } });
  if (q.bell) for (let i = 0; i < 6; i++) if (Math.random() < q.bell) tone(mtof(c[1 + (Math.random() * (c.length - 1) | 0)] + 12 + (Math.random() < 0.4 ? 12 : 0)), t + 0.6 + i * (D / 6.6) + Math.random() * 0.2, 2.6, 0.035, music);
}
function tone(f, t, d, v, out = sfx, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); return o; }
function hiss(t, d, v, f0, f1, type = 'bandpass', at = 0.3) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * at); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(g); g.connect(sfx); s.start(t, Math.random() * 3); s.stop(t + d + 0.1); }
export function play(k) {
  if (!ac || !sound.on) return; const t = ac.currentTime + 0.01, R = Math.random;
  if (k === 'light') { hiss(t, 5, 1.1, 200, 6000, 'lowpass', 0.25); [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((m, i) => tone(mtof(m), t + 0.25 + i * 0.07, 5.5, 0.075)); tone(55, t, 3.5, 0.5); }
  else if (k === 'word') { tone(mtof(38), t, 3, 0.22); tone(mtof(57), t + 0.05, 2.6, 0.05); }
  else if (k === 'chime') [74, 78, 81, 86].forEach((m, i) => tone(mtof(m), t + i * 0.08, 1.8, 0.05));
  else if (k === 'pop') tone(mtof(72 + R() * 14), t, 0.5, 0.05);
  else if (k === 'rumble') { hiss(t, 6, 2.2, 60, 140, 'lowpass', 0.3); hiss(t + 0.3, 5, 0.7, 700, 1800, 'bandpass', 0.4); tone(38, t, 5, 0.5); }
  else if (k === 'rise') { hiss(t, 4.5, 0.9, 260, 3200, 'bandpass', 0.5); [48, 55, 60, 64, 67, 72].forEach((m, i) => tone(mtof(m), t + i * 0.32, 3.4, 0.05)); }
  else if (k === 'wind') { hiss(t, 5.5, 1.5, 320, 1100, 'bandpass', 0.4); hiss(t + 0.8, 4, 0.8, 900, 420, 'bandpass', 0.35); }
  else if (k === 'crack') { hiss(t, 0.3, 1.6, 3200, 700, 'bandpass', 0.004); tone(92, t, 0.35, 0.2); }
  else if (k === 'splash') { hiss(t, 1.1, 1, 2400, 500, 'bandpass', 0.06); }
  else if (k === 'bigsplash') { hiss(t, 3.4, 2.2, 1800, 240, 'lowpass', 0.07); }
  else if (k === 'whale') { const o = tone(150, t, 3.4, 0.16); o.frequency.setValueAtTime(110, t); o.frequency.linearRampToValueAtTime(210, t + 1.2); o.frequency.linearRampToValueAtTime(90, t + 3.2); }
  else if (k === 'bird') for (let i = 0; i < 3; i++) { const s = t + i * 0.13 + R() * 0.05, f = 2300 + R() * 1200, o = tone(f, s, 0.13, 0.025); o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * (0.7 + R() * 0.7), s + 0.1); }
  else if (k === 'harp') [62, 65, 69, 74, 77, 74, 69, 72].forEach((m, i) => { tone(mtof(m), t + i * 0.19, 1.5, 0.07, sfx, 'triangle'); tone(mtof(m + 12), t + i * 0.19, 0.7, 0.018); });
  else if (k === 'flute') [74, 77, 76, 72, 74].forEach((m, i) => tone(mtof(m), t + i * 0.34, 0.62, 0.05));
  else if (k === 'clang') { [1180, 1770, 2660, 3320].forEach((f, i) => tone(f, t, 0.9 - i * 0.16, 0.035)); hiss(t, 0.09, 0.4, 3000, 900, 'bandpass', 0.05); }
  else if (k === 'thunder') { hiss(t, 5.5, 2.6, 180, 50, 'lowpass', 0.06); hiss(t + 0.5, 4.5, 1.8, 90, 60, 'lowpass', 0.3); tone(34, t, 4, 0.4); }
  else if (k === 'thud') { hiss(t, 0.7, 2.4, 220, 60, 'lowpass', 0.03); tone(52, t, 1.6, 0.6); tone(78, t, 0.8, 0.22); }
  else if (k === 'creak') { for (let i = 0; i < 2; i++) { const s = t + i * 0.7 + R() * 0.2, o = tone(120 + R() * 40, s, 1.1, 0.03, sfx, 'sawtooth'); o.frequency.setValueAtTime(110 + R() * 40, s); o.frequency.linearRampToValueAtTime(170 + R() * 50, s + 0.5); o.frequency.linearRampToValueAtTime(100, s + 1); } }
  else if (k === 'sheep') { const o = tone(430, t, 0.6, 0.035, sfx, 'sawtooth'), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 11; g.gain.value = 28; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 0.7); }
  else if (k === 'fire') hiss(t, 1.6, 0.5, 500, 1800, 'bandpass', 0.2);
  else if (k === 'star') tone(mtof(84 + [0, 2, 4, 7, 9][R() * 5 | 0]), t, 1.6, 0.03);
  else if (k === 'breath') hiss(t, 3.6, 0.8, 300, 1500, 'bandpass', 0.55);
  else if (k === 'horn') { for (const [at, note, long] of [[0, 57, 0.7], [0.62, 64, 2.1]]) { const o = tone(mtof(note), t + at, long, 0.12, sfx, 'sawtooth'), p = tone(mtof(note + 0.08), t + at, long, 0.07, sfx, 'square'); for (const q of [o, p]) { q.frequency.setValueAtTime(mtof(note) * 0.94, t + at); q.frequency.linearRampToValueAtTime(mtof(note), t + at + 0.16); } hiss(t + at, long, 0.3, 700, 1500, 'bandpass', 0.2); } }
  else if (k === 'crash') { for (let i = 0; i < 5; i++) { const s = t + i * 0.05 * R(); hiss(s, 0.25 + R() * 0.2, 1.1, 5200, 1400, 'bandpass', 0.01); tone(1500 + R() * 2400, s, 0.3, 0.035); } }
  else if (k === 'roar') { hiss(t, 2.2, 2.4, 120, 420, 'lowpass', 0.25); for (const f of [68, 91, 122]) { const o = tone(f, t, 2, 0.16, sfx, 'sawtooth'); o.frequency.linearRampToValueAtTime(f * 1.5, t + 0.6); o.frequency.linearRampToValueAtTime(f * 0.7, t + 1.9); } }
  else if (k === 'drum') { for (const [d, v] of [[0, 0.5], [0.3, 0.26], [0.45, 0.26], [0.6, 0.5], [0.9, 0.3]]) { const o = tone(150, t + d, 0.34, v); o.frequency.exponentialRampToValueAtTime(62, t + d + 0.16); hiss(t + d, 0.08, v, 1800, 500, 'bandpass', 0.03); } }
  else if (k === 'bees') { for (const f of [196, 207, 233]) { const o = tone(f, t, 2.6, 0.018, sfx, 'sawtooth'); for (let i = 1; i < 9; i++) o.frequency.linearRampToValueAtTime(f * (0.92 + R() * 0.18), t + i * 0.3); } }
  else if (k === 'low') { tone(mtof(33), t, 4.5, 0.3); tone(mtof(39), t + 0.1, 4, 0.09); }
  else if (k.startsWith('say')) { // 說話聲：每一種口音有自己的起伏；同一個號碼就是同一種話
    const M = [[57, 60, 57, 62], [64, 63, 59], [52, 52, 59, 52, 55], [69, 65, 69], [55, 61, 66, 61], [48, 55, 50], [71, 71, 66, 68, 66], [59, 54, 58, 53]][+k.slice(3) || 0], w = ['triangle', 'sawtooth', 'triangle', 'square', 'sawtooth', 'triangle', 'square', 'triangle'][+k.slice(3) || 0];
    M.forEach((m, i) => { const s = t + i * 0.13 + R() * 0.02, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = w; o.frequency.setValueAtTime(mtof(m) * 0.96, s); o.frequency.linearRampToValueAtTime(mtof(m) * 1.03, s + 0.1); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(520 + (m % 5) * 130, s); f.frequency.linearRampToValueAtTime(900 + (m % 3) * 260, s + 0.1); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.11, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.13); o.connect(f); f.connect(g); g.connect(sfx); o.start(s); o.stop(s + 0.15); }); }
  else if (k === 'step') hiss(t, 0.12, 0.16, 900, 400, 'bandpass', 0.1);
  else if (k === 'wstep') hiss(t, 0.35, 0.2, 1500, 600, 'bandpass', 0.1);
}

// ── 朗讀 ──
const synth = window.speechSynthesis;
function pick() { if (!synth) return; const v = synth.getVoices(); sound.zh = v.find(x => /zh[-_]TW/i.test(x.lang) && /premium|enhanced|natural|online/i.test(x.name)) || v.find(x => /zh[-_](TW|Hant)/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; }
if (synth) { pick(); synth.addEventListener?.('voiceschanged', pick); }
export const canSpeak = () => !!(synth && sound.voice && sound.zh);
export function speak(text) { // 回傳 {done:boolean}，由畫面輪詢，語音沒回應也不會卡住
  const st = { done: false }; if (!canSpeak()) { st.done = true; return st; }
  try { const u = new SpeechSynthesisUtterance(text.replace(/[「」『』（）‧]/g, '')); u.voice = sound.zh; u.lang = sound.zh.lang; u.rate = 0.82; u.pitch = 0.9; u.onend = () => st.done = true; u.onerror = () => st.err = st.done = true; synth.speak(u); st.u = u; } catch (e) { st.done = true; }
  return st;
}
export function hush() { try { synth?.cancel(); } catch (e) { } }
