// 說經文：一節一節念，念到某幾個字的時候，畫面就發生事情
import { G, S, bg, enter, fade, input, later, look, me, onUpdate, play, release, say, title, toMarker, until } from './kit.js';

export const LANE = 1.9; // 旅人平常走的那條線（z）
const LIGHT = '#ffe2a0';

// 每念一句就通知一次；同一幕可以有好幾個人在聽。換幕時會自動清掉
export function onPhrase(listener) { const earlier = S.onPhrase; S.onPhrase = earlier ? (...heard) => { earlier(...heard); listener(...heard); } : listener; }

// cues 的寫法：
//   '經文裡的幾個字': 念到那一句時做的事        '7:幾個字': 只看第 7 節
//   '7': 第 7 節一開口                          '7+': 第 7 節念完
// 做的事可以是函式，也可以是一個音效的名字
export async function tell(first, last, cues = {}, { hold = 0.7, endHold = 1.6 } = {}) {
  const verses = []; for (let number = first; number <= last; number++) if (S.ch.verses[number - 1]) verses.push({ number, phrases: S.ch.verses[number - 1].split('|'), hooks: {}, after: null });
  const phraseAt = (verse, words) => { const at = verse.phrases.join('').indexOf(words); if (at < 0) return -1; let length = 0; return verse.phrases.findIndex(phrase => (length += phrase.length) > at); };
  for (const [key, action] of Object.entries(cues)) {
    const run = typeof action === 'string' ? () => play(action) : action, [, number, mark, words] = /^(?:(\d+)([:+]?))?(.*)$/s.exec(key), where = number ? verses.filter(verse => verse.number === +number) : verses;
    if (mark === '+' && where[0]) { where[0].after = run; continue; }
    const verse = where.find(item => phraseAt(item, words) >= 0); if (!verse) { console.error(`第 ${S.ch.num} 章 ${first}–${last} 節裡找不到「${key}」`); continue; }
    const index = phraseAt(verse, words), earlier = verse.hooks[index]; verse.hooks[index] = earlier ? () => { earlier(); run(); } : run;
  }
  for (const verse of verses) { await say(verse.number, { hooks: verse.hooks, hold: verse === verses.at(-1) ? endHold : hold }); if (verse.after) await verse.after(); }
}

// 一幕的開頭：旅人走進來，幕名浮現，走到光柱，鏡頭停在 centre
export async function arrive(centre, label, { from = centre - 13, mark = centre - 4.7, lane = LANE, reach = [6.1, 10, 8.2], up = [3.5, 2.9], turn = 'side', speed = 3.7, colour = LIGHT, pitch, meanwhile } = {}) {
  enter(from, lane, from - 4, centre + 13, speed); await title(S.part); meanwhile?.(); await toMarker(mark, lane, label, { color: colour }); return look(centre, reach, { turn, up, pitch });
}
// 換了景以後，旅人直接站在旁邊看
export function standBy(centre, { reach = [6.1, 10, 8.2], up = [3.5, 2.9], turn = 'side', pitch, lane = LANE } = {}) { enter(centre - 4.9, lane, centre - 12, centre + 13); return look(centre, reach, { turn, up, pitch, d: 0.1 }); }
// 同一幕裡再往前走到下一個地方
export async function moveOn(centre, label, { mark = centre - 4.7, lane = LANE, reach = [6.1, 10, 8.2], up = [3.5, 2.9], turn = 'side', colour = LIGHT, meanwhile } = {}) {
  me.bounds[1] = Math.max(me.bounds[1], centre + 12); release(); meanwhile?.(); await toMarker(mark, lane, label, { color: colour }); return look(centre, reach, { turn, up });
}
// 一邊走一邊聽。steps：[走到哪裡, 提示, 從第幾節, 到第幾節, cues]
export async function walkAndListen(steps, { lane = LANE, colour = LIGHT } = {}) {
  for (const [x, label, first, last, cues, meanwhile] of steps) { let told = false; me.bounds[1] = Math.max(me.bounds[1], x + 8); bg(tell(first, last, cues, { endHold: 0.8 }).then(() => { told = true; })); meanwhile?.(); await toMarker(x, lane, label, { color: colour }); await until(() => told); }
}
export const setOut = async (x, { lane = LANE, until: far = x + 60, speed = 3.7, shift = 1.4 } = {}) => { enter(x, lane, x - 4, far, speed, shift); await title(S.part); };
export const close = (seconds = 1.6, tint) => fade(1, seconds, tint);
// 同一幕裡換一個景：先暗下來，擺好新的場景，再亮起來
export async function changeScene(build, { tint, dark = 1, light = 1.2 } = {}) { await fade(1, dark, tint); input.lock = false; const made = await build(); bg(fade(0, light)); return made; }
export const each = (list, gap, action) => list.forEach((item, index) => later(index * gap, () => action(item, index)));
export const sway = (group, amount = 0.04, speed = 1.7) => onUpdate(() => group.forEach((person, index) => { if (!person.to) person.a.mesh.rotation.z = Math.sin(G.time * speed + index * 0.5) * amount; }));

