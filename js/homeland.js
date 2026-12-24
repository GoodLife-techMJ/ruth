// 伯利恆的麥田和路得記常用的零件：整片大麥田、收割的人、放在地上的燈、合在一起的亮光
import { Actor, Beast, G, Glows, P, R, bg, carry, field, glint, later, look, onUpdate, people, plant, play, setMood, tween } from './kit.js';
import { SKY } from './skies.js';
import { farTown } from './town.js';
import { BEHIND, FRONT, barleyField } from './barley.js';

// 伯利恆城外：路在前面，路後面是一大片大麥，遠遠看得到城
export function barleyLand(sky = {}, { start = 0, town = 22, look = 'ripe', thin = 1, size = 1, reaped, bands = [BEHIND, FRONT], mood = 'land', flowers = 0.04, sun = [0.13, 0.2], ...options } = {}) {
  field({ ...SKY.harvest, place: 'bethlehem', ...sky }, { x0: start - 40, w: 120, hill: 1.1, n: 260, fl: flowers, cr: 0, sun, ...options }); setMood(mood);
  const place = town === null ? null : farTown(start + town, -20, { scale: 0.62, wings: 1, houses: 6, seed: 3 }), barley = barleyField({ from: start - 26, to: start + 56, look, thin, size, bands, ...(reaped === undefined ? {} : { reaped }) }); barley.town = place;
  onUpdate(dt => { if (look !== 'dry' && R() < dt * 5) P().emit({ x: start + R() * 24 - 4, y: 1.4 + R() * 2, z: -3 - R() * 6, vx: 0.6, vy: 0.1, life: 3, size: 0.045, color: '#ffe9a8', bright: 1, sw: 0.5 }); }); return barley;
}
const WORKERS = [['reaper', 'ochre'], ['maid', 'rose'], ['youth', 'moss'], ['father', 'sky'], ['maid', 'sun'], ['servant', 'ash'], ['woman', 'teal'], ['reaper', 'clay']];
// 收割的人：彎腰割、站直，一步一步往前。.stop() 停下來看
export function harvesters(count, startX, { spacing = 2.2, z = -2.1, spread = 0.5, speed = 1.4, offset = 0 } = {}) {
  const team = people(Array.from({ length: count }, (_, index) => { const [kind, garb] = WORKERS[(index + offset) % WORKERS.length]; return [kind, startX + index * spacing, z - (index % 2) * spread, garb]; }), { sp: speed });
  team.busy = true; team.forEach((worker, index) => { let rest = index * 0.5; onUpdate(dt => { if (!team.busy || worker.to) return; rest -= dt; if (rest > 0) return; const stooped = worker.d === 'bow'; worker.face(stooped ? 'side' : 'bow'); rest = stooped ? 0.7 + R() * 0.8 : 1.3 + R(); if (!stooped && R() < 0.5) glint(worker.p.x + 0.6, worker.p.y + 0.5, worker.p.z, '#ffe08a', 4); }); });
  team.stop = (pose = 'side', left = false) => { team.busy = false; team.forEach(worker => { worker.to = null; worker.face(pose, left); }); }; team.start = () => { team.busy = true; };
  team.onward = distance => team.forEach((worker, index) => later(index * 0.2, () => bg(worker.go(worker.p.x + distance, worker.p.z)))); return team;
}
// 地上、天上的亮點
export const lights = (most = 200) => new Glows(most);
export const dot = (group, x, y, z, { colour = '#ffd890', size = 1.6, delay = 0 } = {}) => group.add(x, y, z, colour, G.time + delay, size);
// 用星星連成的線：points 是 [[x, y], …]，seconds 秒之內一顆接一顆亮起來
export function starLine(group, points, { colour = '#ffdc8c', z = -3, spacing = 0.28, size = 0.15, seconds = 1.4, delay = 0 } = {}) {
  const stars = []; points.slice(1).forEach(([x1, y1], index) => { const [x0, y0] = points[index], count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / spacing)); for (let i = index ? 1 : 0; i <= count; i++) stars.push([x0 + (x1 - x0) * i / count, y0 + (y1 - y0) * i / count]); });
  stars.forEach(([x, y], index) => dot(group, x, y, z, { colour, size, delay: delay + seconds * index / stars.length })); return stars;
}
// 頭上、肩上、手裡的東西
export const shoulder = (person, art, { scale = 0.62, dx = -0.24, dy = 1.16 } = {}) => carry(art, person, dx, dy, { scale, sink: 0 });
export const head = (person, art, { scale = 0.6, dy = 1.8 } = {}) => carry(art, person, 0, dy, { scale, sink: 0 });
// 沿著路走的一群人：走在旅人前面，旅人跟上來才繼續走
export const goAhead = (group, x, { gap = 5, spacing = 1.3 } = {}) => group.forEach((person, index) => person.lead(x - index * spacing, person.p.z, gap + index * spacing));
// 一家人的驢子，背上有行李
export function loadedDonkey(x, z = -0.7, { speed = 1.7 } = {}) { const donkey = new Beast('donkey', x, z, { sp: speed }), pack = new Actor('bundle', x, z, { scale: 0.8, shadow: false, sink: 0 }); onUpdate(() => { pack.p.set(donkey.p.x - 0.1, donkey.p.y + 1.18, donkey.p.z + 0.06); }); return donkey; }
// 麥粒從簸箕裡揚起來，糠被風吹走，麥粒落下
export function winnow(x, { z = -1.3, seconds = 2 } = {}) {
  play('wind'); return tween(seconds, () => { for (let i = 0; i < 3; i++) { P().emit({ x: x + (R() - 0.5) * 0.9, y: 1.7 + R() * 0.7, z: z + (R() - 0.5) * 0.4, vx: 0.15 * (R() - 0.5), vy: 2.2 + R() * 1.4, g: 5.6, floor: 0.8, life: 1.4, size: 0.06, color: ['#ffe08a', '#e8b848', '#fff0b0'][i], bright: 1.05, solid: 0.9 }); P().emit({ x: x + (R() - 0.3) * 1.2, y: 2.4 + R(), z: z + (R() - 0.5) * 0.5, vx: 1.8 + R() * 1.8, vy: 0.5 + R() * 0.5, life: 2.4, size: 0.05, color: '#fff6d8', bright: 0.95, solid: 0.5, sw: 1.4 }); } }, t => t);
}
export const orchardBehind = (start, kinds = ['olive', 'fig', 'olive']) => plant(kinds.map((kind, index) => [start + index * 15 - 12, -16.4, kind, 0.8]));
// 躺下、起來：躺著的圖比較寬，另外畫一張。headLeft 是頭朝左
export function lieDown(person, { headLeft = true } = {}) {
  person.to = null; person.a.mesh.visible = false; person.bed = new Actor(`human:${person.kind}:lie:${person.garb}`, person.p.x, person.p.z, { flip: !headLeft, sink: 0.1 }); person.bed.u.uFlip.value = headLeft ? 0 : 1;
  person.wake = (pose = 'sit', left = false) => { person.bed?.remove(); person.bed = null; person.a.mesh.visible = true; person.face(pose, left); }; return person;
}
export { bg };
