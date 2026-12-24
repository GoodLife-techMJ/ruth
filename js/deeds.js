// 旅人動手做的事：拿、交、牽、堆、還
import { Actor, P, beam, bg, carry, fly, gather, glint, groundAt, herd, input, me, onUpdate, play, pointer, goal, until, wait } from './kit.js';

// 旅人手裡拿著東西；.give(x, y, z) 放到那裡
export function hold(art, { dx = 0.4, dy = 0.75, scale = 0.62 } = {}) { const item = carry(art, me, dx, dy, { scale, sink: 0, birth: 0.001, edge: '#ffe2a0' }); play('pop'); bg(item.birth(0.5)); item.give = async (x, y, z, { keep = true, seconds = 0.7 } = {}) => { item.off(); await fly(item, () => [x, y, z], seconds, 1.1); play('chime'); if (!keep) item.remove(); return item; }; return item; }
// 牽著牲畜走：牠會跟在旅人後面。.leave(x, z) 留在那裡
export function lead(beasts, { gap = 1.5, z = 1.1 } = {}) { const group = herd(beasts, { gap, z }); group.leave = (x, depth = -1, spacing = 1.6) => { group.on = false; beasts.forEach((beast, index) => bg(beast.go(x + index * spacing, depth, false))); }; return group; }
// 走近每一個人或東西，碰到就發生 action；label 顯示做到第幾個
export const reachEach = (items, label, action, radius = 1.4) => { input.lock = false; return gather(items, label, action, radius); };
// 搬石頭（或磚）：地上的材料走過去撿，飛到指定的位置堆起來
export async function buildFrom(materials, label, placeOf, { after } = {}) { let placed = 0; await reachEach(materials, label, (item, index) => bg(fly(item, () => placeOf(index), 0.9, 1.8).then(() => { play('clang'); glint(item.p.x, item.p.y, item.p.z, '#ffe2a0', 8); after?.(index); placed++; }))); await until(() => placed === materials.length); }
// 靠近一個人：等旅人走到 radius 以內
export async function approach(target, label, radius = 1.6) { input.lock = false; goal(label); const off = onUpdate(() => pointer(target.p)); await until(() => Math.hypot(me.p.x - target.p.x, (me.p.z - target.p.z) * 0.8) < radius); off(); pointer(null); goal(''); play('chime'); }
export const stones = positions => positions.map(([x, z, scale = 0.62]) => new Actor('rock:' + (1 + Math.abs(Math.round(x)) % 4), x, z, { scale }));
export const sparkle = (x, y, z, colour = '#ffe2a0', amount = 20) => glint(x, y, z, colour, amount);
export const footprints = (x, z) => P().burst(8, (index, random) => ({ x: x + random() - 0.5, y: groundAt(x, z) + 0.1, z, vy: 0.4, life: 1, size: 0.05, color: '#ffe2a0', bright: 1.2 }));
// 亮一下：讓人看見是誰
export function highlight(target, seconds = 3, colour = '#ffe2a0') { const light = beam(target.p.x, target.p.z - 0.1, { h: 5.4, w: 1.5, k: 0.5, color: colour }); const follow = onUpdate(() => { light.mesh.position.x = light.ring.position.x = target.p.x; light.mesh.position.z = target.p.z - 0.1; light.ring.position.z = target.p.z; }); bg(light.show(0.6)); bg(wait(seconds).then(() => light.hide(0.8)).then(follow)); return light; }
