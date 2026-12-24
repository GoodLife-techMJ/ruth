// 城和村子：城門口、街道、遠處的城、晚上的家
import { rng } from './art.js';
import { Actor, G, Glows, S, field, fire, glow, groundAt, later, onUpdate, people, plant, play, room, setMood, tween } from './kit.js';
import { SKY } from './skies.js';

// 有城牆的城：每一章的城高低、塔的位置都不一樣
function walledCity(centre, z, seed) {
  const random = rng(seed * 31 + 7), dice = (from, to) => from + random() * (to - from), walls = [-13.4, -6.7, 0, 6.7, 13.4, 20.1].map(offset => new Actor('citywall:' + (offset === 0 ? 'gate' : 'x'), centre + offset, z, { scale: 1.14 })), lamps = new Glows(80), towerSide = random() < 0.5 ? -1 : 1;
  const homes = [-12.6, -9, -5.6, -2, 1.8, 5.2, 8.8, 12.4, 16].map((offset, index) => { const high = dice(0.8, 2.3) + (index === 4 ? 0.4 : 0), tower = random() < 0.24; return new Actor(tower ? 'tower:' + (1 + index % 3) : 'house:' + (1 + Math.floor(random() * 8)), centre + offset + dice(-0.4, 0.4), z - 2.4 - (index % 2) * 1.5, { y: high, scale: dice(0.92, 1.1) }); }); new Actor('tower:' + (1 + seed % 3), centre + towerSide * dice(3.4, 4.2), z + 0.16, { scale: 1.04 }); if (seed % 2) new Actor('tower:' + (1 + (seed + 1) % 3), centre - towerSide * dice(9.6, 11), z + 0.14, { scale: 0.98 }); if (seed % 3 === 1) [-3, 3].forEach(offset => new Actor('banner:' + (1 + seed % 2), centre + offset * 1.1, z + 0.3, { y: 3.4, scale: 0.6 }));
  return { walls, homes, lit(seconds = 1.6) { homes.forEach((home, index) => later(index / homes.length * seconds, () => { if (home.cv.n < 2) return; home.u.uFrame.value = 1; [[-0.1, 2.9], [1.3, 2.9]].forEach(([dx, dy]) => lamps.add(home.p.x + dx, home.p.y + dy, home.p.z + 0.3, '#ff9c3c', G.time, 0.7)); })); }, dark(seconds = 1.6) { homes.forEach((home, index) => later(index / homes.length * seconds, () => { if (home.cv.n > 1) home.u.uFrame.value = 0; })); return tween(seconds, t => { lamps.u.k.value = 1 - t; }); } };
}
// 山上或平原上的一座小城，擺在遠一點的地方。ruin() 牆塌下來
export function farTown(x, z = -9, { scale = 0.62, wings = 1, houses = 5, seed = 1, y } = {}) {
  const random = rng(seed * 17 + 3), options = extra => ({ scale: scale * (extra || 1), shadow: false, ...(y !== undefined ? { y } : {}) }), walls = []; for (let i = -wings; i <= wings; i++) walls.push(new Actor('citywall:' + (i === 0 ? 'gate' : 'x'), x + i * 6 * scale, z, options()));
  const homes = Array.from({ length: houses }, (_, index) => new Actor(random() < 0.2 ? 'tower:' + (1 + index % 3) : 'house:' + (1 + Math.floor(random() * 8)), x + (index - (houses - 1) / 2) * 3.1 * scale, z - 0.8 - (index % 2) * 0.7, { ...options(0.86), y: (y ?? groundAt(x, z)) + 1.1 * scale + random() * 0.7 }));
  return { x, z, walls, homes, p: walls[wings].p, light(seconds = 1.2) { homes.forEach((home, index) => later(index / homes.length * seconds, () => { if (home.cv.n > 1) home.u.uFrame.value = 1; })); }, dark(seconds = 1.2) { homes.forEach((home, index) => later(index / homes.length * seconds, () => { if (home.cv.n > 1) home.u.uFrame.value = 0; })); }, ruin() { walls.forEach((wall, index) => later(index * 0.25, () => { wall.setArt('rubblewall'); play('thud'); })); homes.forEach((home, index) => later(0.4 + index * 0.15, () => { home.u.uTint.value.set('#1a1010'); home.mesh.scale.y = 0.6; })); } };
}
// 城門口：審判的地方。長老坐在門旁的石凳上
export function cityGate(sky = {}, { centre = 10, elders = 3, z = -4.8, mood = 'city', bench = 3.6, place = 'salem', extras = true, seed = (S.ch?.num || 1) * 5 + S.part } = {}) {
  field({ ...SKY.morning, place, ...sky }, { x0: centre - 40, w: 100, hill: 0.7, n: 420, fl: 0.12, cr: 0.03, sun: [0.13, 0.2] }); setMood(mood);
  const city = walledCity(centre, z, seed), seat = new Actor('elderbench', centre + bench, -3.5, { scale: 0.92 }), council = people([['judge', centre + bench - 1.6, -3.1, 'royal'], ['elder', centre + bench, -3.1, 'wool'], ['elder', centre + bench + 1.6, -3.1, 'plum'], ['judge', centre + bench + 2.9, -3.1, 'sky']].slice(0, elders), { sp: 2 }); council.forEach(person => person.face('sit'));
  if (extras) { const trees = ['olive', 'palm', 'fig', 'cypress:' + (1 + seed % 3), 'veg:poplar:1']; plant([[centre - 9.4 - seed % 3, -3.6, trees[seed % 5], 0.86], [centre + 11.4 + seed % 2, -3.6, trees[(seed + 2) % 5], 0.8], [centre - 8.8, 5, 'bush:2', 0.6]]); if (seed % 3 === 0) new Actor('stall', centre - 6.6, -2.9, { scale: 0.9 }); if (seed % 4 === 1) new Actor('well', centre - 7, -2.8, { scale: 0.86 }); } return { city, seat, elders: council, centre, gateX: centre };
}
// 村子的街：一排房子，井在路旁
export function village(sky = {}, { start = 0, houses = 7, mood = 'city', place = 'hebron', well = 14, spacing = 6.2, z = -5.6, ...options } = {}) {
  field({ ...SKY.gold, place, ...sky }, { x0: start - 34, w: 112, hill: 0.8, n: 460, fl: 0.18, cr: 0.03, sun: [0.13, 0.2], ...options }); setMood(mood);
  const homes = Array.from({ length: houses }, (_, index) => new Actor('house:' + (1 + (index * 3 + 1) % 8), start - 8 + index * spacing, z - (index % 3) * 0.7, { scale: 0.98 })); if (well !== null) new Actor('well', start + well, -2.9, { scale: 0.92 }); plant([[start - 12.6, -6.4, 'olive'], [start + houses * spacing - 5, -6.4, 'fig']]);
  homes.light = (seconds = 1.2) => homes.forEach((home, index) => later(index / homes.length * seconds, () => { if (home.cv.n > 1) home.u.uFrame.value = 1; })); homes.dark = () => homes.forEach(home => { home.u.uFrame.value = 0; }); return homes;
}
// 有平頂的房子：人可以站在屋頂上（高度 ROOF）
export function roofHouse(x, { railed = false, scale = 1, z = -4.4 } = {}) { const house = new Actor('roofhouse:' + (railed ? 'railed' : 'bare'), x, z, { scale }); house.roof = 0.75 + 4.3 * scale; house.rail = () => house.setArt('roofhouse:railed'); return house; }
// 站在高處的人：走路不會掉下來
export function standAt(person, height) { onUpdate(() => { person.p.y = height; }); return person; }
// 晚上的家：燈、餐桌、一家人
export function home(sky = {}, { centre = 9, table = true, mood = 'rest', day = false, door = 18, family = true, lamps = [2, 13] } = {}) {
  const house = room({ hemiI: 0.92, keyI: 0.8, ...sky }, { door, x1: 26, warmK: 40, lampsAt: lamps, day }); setMood(mood); if (table) new Actor('spread', centre, -1.9, { scale: 0.94 });
  const members = family ? people([['father', centre - 2.7, -1.7, 'ochre'], ['mother', centre + 2.7, -1.7, 'teal'], ['boy', centre - 1.2, -0.5, 'sky', 0.72], ['girl', centre + 1.2, -0.5, 'rose', 0.72]], { sp: 2.4 }) : []; if (family) { members[0].face('side'); members[1].face('side', true); members[2].face('up'); members[3].face('up'); }
  return { house, family: members, father: members[0], mother: members[1], boy: members[2], girl: members[3], centre };
}
export function bonfire(x, z = -1, scale = 1) { new Actor('hearth', x, z - 0.1, { scale: 0.9 * scale, shadow: false }); const flame = fire(x, z, 0.8, scale, 1); glow(x, 2.8, z + 1.4, () => flame.k, { c: '#ffa850', dist: 14, k: 24 }); return flame; }
export const passersBy = (list, speed = 1.4) => { const walkers = people(list, { sp: speed }); walkers.forEach((person, index) => { const from = person.p.x, range = 5 + index % 3 * 2; let away = index % 2 === 0; onUpdate(() => { if (person.halted || person.to) return; away = !away; person.rest = ['side', !away]; person.to = { x: from + (away ? range : 0), z: person.p.z }; }); }); return walkers; };

