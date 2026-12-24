// 路得記的人物表：叫名字就請他上場。每個人有固定的樣子和衣服顏色
import { Actor, P, R, above, bg, carry, glint, later, onUpdate, people, play, presence, talk, tween, vanish, wait } from './kit.js';
import { showName } from './troupe.js';

const ROLES = {
  以利米勒: ['elimelech', 'ochre'], 拿俄米: ['naomi', 'plum'], 年老的拿俄米: ['naomiold', 'plum'], 瑪倫: ['mahlon', 'sky'], 基連: ['chilion', 'moss'], 路得: ['ruth', 'teal'], 俄珥巴: ['orpah', 'rose'],
  波阿斯: ['boaz', 'clay'], 監管收割的僕人: ['overseer', 'ash'], 至近的親屬: ['kinsman', 'royal'], 婦人: ['mother', 'rose'], 鄰舍的婦人: ['wife', 'sun'],
  法勒斯: ['perez', 'clay'], 希斯崙: ['hezron', 'moss'], 蘭: ['ram', 'teal'], 亞米拿達: ['amminadab', 'ochre'], 拿順: ['nahshon', 'royal'], 撒門: ['salmon', 'plum'], 俄備得: ['obed', 'sun'], 耶西: ['jesse', 'wool'], 大衛: ['david', 'sky'],
};
// 同一個人在畫面上的名牌
const LABELS = { 年老的拿俄米: '拿俄米' };
export function cast(name, x, { z = -1.1, face = 'side', flip = false, garb, scale = 1, speed = 2.2, label = LABELS[name] || name, height = 2.35, hidden = false } = {}) {
  const [kind, cloth] = ROLES[name] || ['man', 'ochre'], person = people([[kind, x, z, garb || cloth, scale]], { sp: speed, ...(hidden ? { birth: 0.001 } : {}) })[0]; person.face(face, flip);
  person.tag = talk(label, above(person.p, height * scale)); person.named = (seconds = 2.8) => { showName(person.tag, seconds); return person; }; person.appear = (seconds = 1) => bg(person.a.birth(seconds)); person.leave = (seconds = 1) => bg(vanish(person, seconds)); return person;
}
// 換一個樣子（剪了頭髮、換了衣服）
export function recast(person, name) { const [kind, garb] = ROLES[name]; person.kind = kind; person.garb = garb; person.look(person.d || 'down', person.a.flip); return person; }
// 耶和華說話的光：.pulse() 亮一下
export function heaven(x, { z = -3, width = 0.46, rest = 0.55, lamp = 7 } = {}) { const light = presence(x, z, width, lamp); bg(light.to(rest, 1.6)); light.pulse = (peak = 1.6) => { play('light'); bg(light.to(peak, 0.9).then(() => light.to(rest + 0.2, 1.8))); }; return light; }
export const sparkle = (target, colour = '#ffe2a0', amount = 18, up = 1.4) => { const spot = target.p || target; glint(spot.x, spot.y + up, spot.z + 0.2, colour, amount); };
export const holding = (person, art, { dx = 0.4, dy = 0.1, scale = 0.8, ...rest } = {}) => carry(art, person, dx, dy, { scale, sink: 0, ...rest });
// 一排人依次做一件事
export const oneByOne = (group, gap, action) => group.forEach((person, index) => later(index * gap, () => action(person, index)));
export const exit = (group, distance, { speed, gap = 0.08 } = {}) => oneByOne(group, gap, person => { if (speed) person.sp = speed; person.rest = ['side', distance < 0]; bg(person.go(person.p.x + distance, person.p.z)); });
export const nod = (thing, angle, seconds = 0.8) => { const from = thing.mesh.rotation.z; return bg(tween(seconds, t => { thing.mesh.rotation.z = from + (angle - from) * t; })); };
export { wait, Actor, P, R };
