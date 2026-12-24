// 章節登記表（由建置工具產生）：一章 = 一份經文檔 scriptureNN.js ＋ 一份劇本檔 chNN.js
import './cast.js';
import './wares.js';
import './harvest.js';
import * as text1 from './scripture01.js';
import { SCENES as scenes1 } from './ch01.js';
import * as text2 from './scripture02.js';
import { SCENES as scenes2 } from './ch02.js';
import * as text3 from './scripture03.js';
import { SCENES as scenes3 } from './ch03.js';
import * as text4 from './scripture04.js';
import { SCENES as scenes4 } from './ch04.js';
import { G, abortAll, bg, flash, tweenEnv } from './engine.js';
import { S, wipeUI } from './story.js';
import { BLUE, open } from './stagecraft.js';
import { input } from './hero.js';
import { SKY } from './skies.js';

const makeChapter = (text, scenes) => ({ ...text.CHAPTER, verses: text.VERSES, parts: text.PARTS, fin: SKY[text.CHAPTER.sky], scenes });
export const CHAPTERS = [
  makeChapter(text1, scenes1),
  makeChapter(text2, scenes2),
  makeChapter(text3, scenes3),
  makeChapter(text4, scenes4),
];
export const chapter = number => CHAPTERS.find(item => item.num === number);

export async function playFrom(number, part = 1) { // 從某一章的某一幕開始，走到那一章結束
  abortAll(); wipeUI(); flash.white = 0; flash.black = 1; input.lock = false; const run = G.run, current = S.ch = chapter(number), last = current.parts.length;
  try {
    for (let i = part; i <= last; i++) { S.part = i; await current.scenes[i - 1](); if (run !== G.run) return; if (i < last) G.updates.clear(); wipeUI(); }
    S.day = last + 1; S.onDay?.(S.day); S.onEnd?.(); bg(tweenEnv({ ...BLUE, rays: 0.1, ...current.fin }, 4)); await open(3);
  } catch (error) { if (typeof error !== 'symbol') throw error; }
}
