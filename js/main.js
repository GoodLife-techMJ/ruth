// 進入點：介面、存檔、主迴圈
import { G, bg, initRenderer, step, render, resize, setQuality, quality, env, rig, scene, camera, renderer, refl } from './engine.js';
import { makeSky, makeParticles, worldTick, setGlyphs, refs } from './world.js';
import { bindInput, input, me } from './hero.js';
import { S, verseText, verseLabel, godText, heardOf, measure } from './story.js';
import { unlock, sound, setSound, hush, musicTick } from './audio.js';
import { CHAPTERS, chapter, playFrom } from './chapters.js';
import { openingScene, leave } from './opening.js';
import { BOOK } from './book.js';
import { GLYPHS } from './glyphs.js';
import { linkVolumes, showNextVolume } from './volumes.js';

const $ = id => document.getElementById(id), KEY = BOOK.saveKey;
let save = {}; try { save = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };
S.god = save.god || '上帝'; sound.voice = save.voice ?? true; sound.on = save.sound ?? true; 
save.read ||= {}; // 每一章聽過哪些節
for (const c in save.read) save.read[c].forEach(n => heardOf(c).add(n)); S.ch = chapter(1);

setGlyphs(GLYPHS); try { initRenderer($('c')); } catch (e) { $('wait').textContent = '這個瀏覽器沒有開啟 3D 繪圖（WebGL），畫面出不來。請換最新版的 Safari、Chrome 或 Edge 再試一次。'; throw e; } makeSky(); makeParticles(); bindInput($('c'), $('stick'));
const cnNum = n => { const d = '一二三四五六七八九', t = n / 10 | 0, o = n % 10; return (t > 1 ? d[t - 1] : '') + (t ? '十' : '') + (o ? d[o - 1] : ''); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ── 介面 ──
function hud() {
  const p = S.ch.parts; $('count').textContent = `${heardOf(S.ch.num).size}／${S.ch.verses.length}`; $('where').textContent = p[S.day - 1]?.cn || '';
  if ($('dots').children.length !== p.length) $('dots').replaceChildren(...p.map(() => document.createElement('i'))); $('dots').classList.toggle('many', p.length > 5); [...$('dots').children].forEach((e, i) => e.className = i + 1 < S.day ? 'done' : i + 1 === S.day ? 'now' : '');
}
S.onHeard = () => { save.read[S.ch.num] = [...heardOf(S.ch.num)]; store(); hud(); };
S.onDay = d => { if (d <= S.ch.parts.length) { save.at = [S.ch.num, d]; store(); } hud(); };
S.onEnd = () => {
  const next = CHAPTERS[S.ch.num]; const isLastChapter = S.ch.num === BOOK.chapterCount; $('finh').textContent = isLastChapter ? `${BOOK.name}　完` : `${S.ch.cn}　完`; $('finline').textContent = godText(S.ch.end); $('fintext').textContent = `讀${S.ch.cn}全文`; $('again').onclick = () => start(S.ch.num, 1);
  $('next').hidden = !next; if (next) { $('next').textContent = `走進${next.cn}　${next.title}`; $('next').onclick = () => start(next.num, 1); } else save.at = null; $('finmore').hidden = !!next; showNextVolume(isLastChapter); $('finmore').textContent = isLastChapter ? BOOK.closing : `第${cnNum(S.ch.num + 1)}章的場景還沒有製作`; store();
  $('fin').hidden = false; document.body.dataset.mode = 'end'; rig.reserve = innerHeight - $('finh').getBoundingClientRect().top; // 結尾畫面也讓出人物
};
function start(c, part = 1) { document.activeElement?.blur(); unlock(); leave(); document.body.dataset.mode = 'play'; $('book').close?.(); G.paused = false; playFrom(c, part); }
// ── 開場：先只有書名，點一下才進到章節 ──
let more = () => { }, listRO = null, opening = null;
function cover() { hush(); document.body.dataset.mode = 'cover'; $('coverline').replaceChildren(...BOOK.cover.text.split(/(?<=，)/).map(phrase => Object.assign(document.createElement('span'), { textContent: phrase }))); $('coverref').textContent = BOOK.cover.ref; opening = openingScene(); }
function enter() { if (document.body.dataset.mode !== 'cover') return; unlock(); home(); }
function home() {
  if (document.body.dataset.mode !== 'cover') cover(); document.body.dataset.mode = 'home'; hush();
  $('chs').replaceChildren(...CHAPTERS.map(c => { const b = document.createElement('button'); b.append(...[c.cn, c.title].map(t => Object.assign(document.createElement('span'), { textContent: t }))); b.onclick = () => start(c.num, 1); return b; }));
  const L = $('chs'), topOf = b => b.getBoundingClientRect().top - L.getBoundingClientRect().top + L.scrollTop; more = () => { const n = [...L.children].filter(b => topOf(b) + b.offsetHeight * 0.6 > L.scrollTop + L.clientHeight).length; L.style.setProperty('--z', n > 0 ? 0.15 : 1); L.style.setProperty('--a', L.scrollTop > 4 ? 0.15 : 1); $('chmore').hidden = L.scrollHeight - L.clientHeight < 7; $('chmore').textContent = n ? `▼ 往下滑，還有 ${n} 章` : '▲ 往上滑，看前面幾章'; }; L.onscroll = more; const seek = () => { const cur = L.children[(save.at?.[0] || 1) - 1]; if (cur) L.scrollTop = Math.max(0, topOf(cur) - 4); more(); }; seek(); listRO?.disconnect(); listRO = new ResizeObserver(seek); listRO.observe(L); // 章數多了就上下滑，先捲到上次走到的那一章
  const [c, p] = save.at || [], on = chapter(c)?.parts[p - 1]; $('resume').hidden = !(on && (p > 1)); if (on) { $('resume').textContent = `繼續：${on.cn}`; $('resume').onclick = () => start(c, p); } bg(opening.enter()); // 版面排好了，場景才知道書名能放哪裡
}
linkVolumes(BOOK.id); $('fintext').onclick = openBook; $('goHome').onclick = home; $('cover').onclick = enter; $('back').onclick = cover;
$('open').onclick = $('open2').onclick = openBook; $('close').onclick = () => $('book').close(); $('book').addEventListener('close', () => { G.paused = false; setTimeout(() => $('open').blur()); });
$('book').addEventListener('click', e => { if (e.target === $('book')) $('book').close(); });
let tab = 1;
function openBook() { tab = document.body.dataset.mode === 'home' ? (save.at?.[0] || 1) : S.ch.num; G.paused = true; hush(); $('book').showModal(); drawBook(); }
function drawBook() {
  const L = $('list'), ch = chapter(tab), got = heardOf(tab); L.replaceChildren(); $('bookh').textContent = `${BOOK.name}${ch.cn}`;
  $('tabs').replaceChildren(...CHAPTERS.map(c => { const b = document.createElement('button'); b.textContent = c.cn; b.setAttribute('aria-pressed', c.num === tab); b.onclick = () => { tab = c.num; drawBook(); $('list').scrollTop = 0; }; return b; })); $('tabs').children[tab - 1].scrollIntoView?.({ inline: 'center', block: 'nearest' });
  for (const d of ch.parts) {
    const h = document.createElement('header'), t = document.createElement('h3'), b = document.createElement('button'); t.textContent = `${d.cn}　${godText(d.name)}`; b.textContent = '從這裡開始'; b.onclick = () => start(tab, d.n); h.append(t, b); L.append(h);
    for (let n = d.verses[0]; n <= d.verses[1]; n++) { if (!ch.verses[n - 1]) continue; const p = document.createElement('p'), s = document.createElement('sup'); s.textContent = verseLabel(n, ch); p.append(s, verseText(n, ch)); if (!got.has(n)) p.className = 'dim'; L.append(p); }
  }
  if (ch.note) { const q = document.createElement('small'); q.textContent = godText(ch.note); L.append(q); }
  const c = document.createElement('small'); c.textContent = '經文：FHL和合本，取自信望愛站 bible.fhl.net。字型：俐方體 11 號、思源宋體。'; L.append(c);
  document.querySelectorAll('[data-god]').forEach(b => b.setAttribute('aria-pressed', b.dataset.god === S.god));
  $('voice').setAttribute('aria-pressed', sound.voice); $('voice').textContent = sound.zh ? (sound.voice ? '朗讀：開' : '朗讀：關') : '此裝置沒有中文語音'; $('voice').disabled = !sound.zh;
  $('snd').setAttribute('aria-pressed', sound.on); $('snd').textContent = sound.on ? '音樂音效：開' : '音樂音效：關'; $('heard').textContent = `已聆聽 ${got.size}／${ch.verses.length} 節`;
}
document.querySelectorAll('[data-god]').forEach(b => b.onclick = () => { S.god = save.god = b.dataset.god; store(); drawBook(); });
$('voice').onclick = () => { sound.voice = save.voice = !sound.voice; if (!sound.voice) hush(); store(); drawBook(); };
$('snd').onclick = () => { save.sound = !sound.on; unlock(); setSound(save.sound); store(); drawBook(); };

// ── 主迴圈 ──
let last = 0, slow = 0, cnt = 0;
export function frame(dt, draw = true) { if (!G.paused) { if (calm) rig.shake = 0; step(dt); worldTick(dt); } if (draw) render(); }
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden) return; frame(Math.min(0.05, raw)); musicTick();
  if (raw < 0.2) { slow = slow * 0.96 + raw * 0.04; if (++cnt > 90 && slow > 0.026 && quality > 0.5) { cnt = 0; setQuality(quality * 0.8); } } // 手機跑不動時自動降解析度
}
let wide = innerWidth > innerHeight;
new ResizeObserver(() => { resize(); measure(); more(); const w = innerWidth > innerHeight, m = document.body.dataset.mode; if (w !== wide) { wide = w; if (m === 'cover' || m === 'home') { cover(); if (m === 'home') home(); } } }).observe($('c')); document.fonts?.ready.then(() => { measure(); more(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
const boot = d => {
  cover(); hud(); document.body.classList.add('ready'); const h = /^#ch(\d+)-([1-9])$/.exec(location.hash.replace('#day-', '#ch1-')); // 可以直接連到某一幕，例如 #ch2-4
  if (d?.at) start(...d.at); else if (h && chapter(+h[1])?.parts[h[2] - 1]) { home(); const p = chapter(+h[1]).parts[h[2] - 1]; $('resume').hidden = false; $('resume').textContent = `走進：${p.cn}`; $('resume').onclick = () => start(+h[1], +h[2]); }
  if (window.__manual) window.__t = { frame, G, S, me, input, rig, env, refs, scene, camera, renderer, start, refl, home, cover, reveal: () => opening.reveal() }; else requestAnimationFrame(t => { last = t; loop(t); });
};
window.claude?.hot?.snapshot?.(() => ({ at: document.body.dataset.mode === 'play' ? [S.ch.num, S.day] : null }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
