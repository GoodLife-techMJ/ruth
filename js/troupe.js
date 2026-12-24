// 人群的調度：叫名字、走位、整排的動作。每一章都會用到
import { Beast, P, R, above, bg, carry, later, onUpdate, people, rig, talk, tween, wait } from './kit.js';

export const showName = (tag, seconds = 2) => { tag.on = true; later(seconds, () => tag.on = false); };
export const nameTag = (person, name, height = 2.35) => talk(name, above(person.p, height));
export const walkTo = (person, x, z = person.p.z, faceLeft = false) => { person.rest = ['side', faceLeft]; return person.go(x, z); };
export const faceEveryone = (group, pose, faceLeft = false) => group.forEach(person => person.face(pose, faceLeft));
export const walkEveryone = (group, startX, { spacing = 1.2, faceLeft = false, delay = 0 } = {}) => Promise.all(group.map(async (person, index) => { if (delay) await wait(index * delay); return walkTo(person, startX + index * spacing, person.p.z, faceLeft); }));
export const tremble = (group, strength = 0.07) => group.forEach((person, index) => { const homeX = person.p.x; bg(tween(1, t => person.p.x = homeX + Math.sin(t * 24 + index) * strength * (1 - t))); });
export const weep = (person, seconds = 4) => bg(tween(seconds, () => { if (R() < 0.16) P().emit({ x: person.p.x + (R() - 0.5) * 0.5, y: person.p.y + 1.3, z: person.p.z + 0.3, vy: -0.5, life: 1.6, size: 0.05, color: '#a8d4ff', bright: 1.3 }); }));

// 直的螢幕比較窄：天上的東西要縮小、擺低一點

// 以色列百姓：男女老少輪流，spread 是前後錯開的深度
const ISRAELITES = [['man', 'ochre'], ['woman', 'rose'], ['youth', 'moss'], ['elder', 'wool'], ['girl', 'sun', 0.7], ['man', 'clay'], ['boy', 'sky', 0.66], ['woman', 'teal'], ['crone', 'plum'], ['man', 'sky'], ['wife', 'clay'], ['youth', 'ochre'], ['boy', 'moss', 0.56], ['woman', 'moss']];
export function israelites(count, startX, { spacing = 1, z = -1.2, spread = 0.9, speed = 2.4, hidden = false, offset = 0, adultsOnly = false } = {}) {
  const pool = adultsOnly ? ISRAELITES.filter(entry => !entry[2]) : ISRAELITES;
  const crowd = people(Array.from({ length: count }, (_, index) => { const [kind, garb, scale = 1] = pool[(index + offset) % pool.length]; return [kind, startX + index * spacing, z - (index * 0.618 % 1) * spread, garb, scale]; }), { sp: speed, ...(hidden ? { birth: 0.001 } : {}) });
  crowd.appear = (seconds = 0.7, delay = 0.12) => crowd.forEach((person, index) => later(index * delay, () => bg(person.a.birth(seconds)))); return crowd;
}

// 走不完的隊伍：人和牲畜從左邊走到右邊，走出畫面的又從左邊接上，跟著鏡頭走
// loads 是肩上、手裡的東西；.halt() 停下來
export function procession(count, { speed = 1.5, width = 24, z = -1.2, spread = 1.8, animals = [], loads = [], offset = 0, adultsOnly = false } = {}) {
  const startX = rig.x - width / 2, crowd = israelites(count, startX, { spacing: width / count, z, spread, speed, offset, adultsOnly }), herd = animals.map((kind, index) => new Beast(kind, startX + (index + 0.5) * width / animals.length, z + 1.1 - (index % 2) * 0.5 - (index % 3 === 2 ? spread + 1 : 0), { sp: speed }));
  crowd.forEach((person, index) => { const load = loads[index % (loads.length || 1)]; if (load) person.load = carry(load.art, person, load.dx ?? -0.12, load.dy ?? 1.28, { scale: load.scale ?? 0.6, sink: 0 }); });
  const march = { crowd, herd, walking: true, halt(pose = 'down') { march.walking = false; crowd.forEach(person => { person.to = null; person.face(pose); }); herd.forEach(animal => { animal.to = null; }); } };
  const wrap = position => { const over = position.x - (rig.x + width / 2 + 1); if (over > 0) position.x -= width + 2; };
  onUpdate(() => { if (!march.walking) return; crowd.forEach(person => { wrap(person.p); person.rest = ['side', false]; person.to = { x: person.p.x + 4, z: person.p.z }; }); herd.forEach(animal => { wrap(animal.p); animal.to = [animal.p.x + 4, animal.p.z]; }); }); return march;
}
