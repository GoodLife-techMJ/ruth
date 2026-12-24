// 路得記第三章：四幕。安身之處 → 簸大麥 → 你是誰 → 六簸箕大麥
import { Actor, P2, bg, figure, fly, later, look, people, play, presence, release, setMood, tween, tweenEnv, until, wait } from './kit.js';
import { walkTo } from './troupe.js';
import { SKY } from './skies.js';
import { arrive, changeScene, close, setOut, standBy, tell } from './narrate.js';
import { glimpse, pictureHeight, pictureRow } from './visions.js';
import { cast, sparkle } from './actors.js';
import { bonfire, home, village } from './town.js';
import { threshingFloor } from './land.js';
import { highlight, reachEach } from './deeds.js';
import { barleyLand, lieDown, shoulder, winnow } from './homeland.js';

const NEW_CLOTHES = 'lilac'; // 換上的衣服
// 晚上的禾場：踏平的場、一大堆麥子、插著的叉子，遠遠看得到伯利恆
function threshingGround(sky, { heap = 1, mood = 'night', moon, town = -9 } = {}) {
  const barley = barleyLand({ ...sky }, { town, reaped: 99, mood, sun: null, moon, flowers: 0 }), floor = threshingFloor(10, -1.8, { oxen: 0, walking: false }), pile = new Actor('barleyheap:3', 12.8, -3, { scale: 1.06, birth: heap }); new Actor('winnowfork', 15.6, -3.2, { scale: 0.96 }); new Actor('barleysheaf:1', 4.6, -2.8, { scale: 0.92 }); new Actor('shock', 2.2, -3, { scale: 0.92 }); return { barley, floor, pile };
}
const NIGHT = { ...SKY.night, hemiI: 1.08, keyI: 1.3, stars: 1.2 };
function sleeping({ ruth = true } = {}) { const boaz = lieDown(cast('波阿斯', 11, { z: -1.6 })), mat = new Actor('sleepmat', 11.1, -1.75, { scale: 1, shadow: false }), blanket = new Actor('coverlet', 12.1, -1.4, { scale: 0.8, shadow: false }); return { boaz, mat, blanket, ruth: ruth ? cast('路得', 13.7, { garb: NEW_CLOTHES, z: -1.2, face: 'sit', speed: 1.1 }) : null }; }

async function aRestingPlace() {
  home({ hemiI: 1.1, keyI: 1.1 }, { centre: 10.4, family: false, mood: 'rest', door: 18, lamps: [], day: true }); const naomi = cast('年老的拿俄米', 8.8, { z: -1.4 }), ruth = cast('路得', 11.8, { z: -1.2, flip: true }); await arrive(10.4, '走進拿俄米的家'); const high = pictureHeight();
  await tell(1, 2, { '拿俄米對她說': () => naomi.named(2.4), '安身之處': () => { glimpse('house:1', 10.4, high, { size: 3.6, seconds: 3.4 }); play('harp'); }, '波阿斯不是': () => { glimpse('human:boaz:down:clay', 10.4, high, { size: 2.6, seconds: 3 }); play('chime'); }, '簸大麥': () => { const row = pictureRow(['graintray', 'winnowfork'], 10.4, high, { size: 2.4, spacing: 2.6 }); row.show(); later(3.4, () => row.hide()); play('wind'); } }, { endHold: 0.8 });
  await tell(3, 5, { '沐浴抹膏': () => { const row = pictureRow(['basin', 'oilhorn'], 10.4, high, { size: 2.2, spacing: 2.6 }); row.show(); later(2.6, () => row.hide()); play('splash'); }, '換上衣服': () => { bg(ruth.wear(NEW_CLOTHES)); sparkle(ruth, '#e0d0ff', 26); play('rise'); }, '不要使那人': 'low', '到他睡的時候': () => { bg(tweenEnv({ hemiI: 0.8, keyI: 0.7 }, 5)); play('breath'); }, '掀開': () => { glimpse('coverlet', 10.4, high, { size: 2.4, seconds: 3 }); }, '所當做的事': 'chime', '5:路得說': () => { ruth.named(2.4); }, '我必遵行': () => { ruth.face('down'); play('flute'); } }, { endHold: 2.2 }); await close();
}

async function winnowing() {
  // 傍晚起風的時候，大家在場上簸大麥
  const ground = threshingGround({ ...SKY.dusk }, { heap: 0.34, mood: 'land' }), boaz = cast('波阿斯', 10.4, { z: -1.9, flip: true }), helpers = people([['servant', 7.6, -2.2, 'ash'], ['reaper', 14.6, -1.6, 'ochre']], { sp: 1.6 }), ruth = cast('路得', -2, { garb: NEW_CLOTHES, speed: 1.8, z: -0.8 }); helpers.forEach((person, index) => person.face('side', index === 1)); const trays = [[6.4, 1.4], [10, 2.4], [13.6, 1.3]].map(([x, z]) => new Actor('graintray', x, z, { scale: 0.8, shadow: false }));
  await setOut(-1.4); let told = false; ruth.lead(3.6, -0.8, 4); bg(tell(6, 6, { '下到場上': () => { ruth.named(2.8); play('step'); }, '所吩咐': () => { play('breath'); } }, { endHold: 1 }).then(() => { told = true; })); let full = 0.34;
  await reachEach(trays, '幫忙簸大麥', (tray, index) => { bg(fly(tray, () => [tray.p.x, 1.9, tray.p.z - 0.4], 0.4, 0.5)); bg(winnow(tray.p.x, { z: tray.p.z - 0.4, seconds: 1.8 })); later(1.8, () => { tray.setArt('graintray:empty'); bg(fly(tray, () => [tray.p.x, 0.78, tray.p.z], 0.5, 0.2)); }); const from = full; full = Math.min(1, full + 0.24); bg(tween(1.8, t => { ground.pile.u.uBirth.value = from + (full - from) * t; })); if (index === 1) boaz.named(2.6); }, 1.5); await until(() => told); await wait(1.4); await close(1.2);
  // 夜裡：吃喝完了，睡在麥堆旁邊
  const night = await changeScene(() => { const place = threshingGround(NIGHT, { mood: 'night' }), flame = bonfire(7, -1.2, 0.8), boaz = cast('波阿斯', 9.4, { z: -1.4, face: 'sit' }), friends = people([['servant', 5.6, -1.6, 'ash'], ['reaper', 8, -2.2, 'ochre']], { sp: 1.4 }); friends.forEach(person => person.face('sit')); return { place, flame, boaz, friends, ruth: cast('路得', 1.2, { garb: NEW_CLOTHES, z: -1.8, face: 'side', speed: 0.9 }) }; }, { dark: 0.2 }); standBy(10.2);
  await tell(7, 7, { '吃喝完了': () => { play('fire'); }, '心裡歡暢': 'flute', '就去睡在': () => { night.friends.forEach((person, index) => later(index * 0.3, () => bg(walkTo(person, -12, person.p.z, true)))); bg(walkTo(night.boaz, 11, -1.6).then(() => { new Actor('sleepmat', 11.1, -1.75, { shadow: false }); new Actor('coverlet', 12.1, -1.4, { scale: 0.8, shadow: false }); lieDown(night.boaz); })); bg(tween(5, t => { night.flame.k = 1 - 0.76 * t; })); play('step'); }, '路得便悄悄': () => { bg(night.ruth.go(6, 0.2).then(() => night.ruth.go(13.7, 0)).then(() => night.ruth.go(13.7, -1.2)).then(() => night.ruth.face('sit'))); play('breath'); }, '躺臥在那裡': () => { play('star'); } }, { endHold: 5 }); await close();
}

async function whoAreYou() {
  const place = threshingGround(NIGHT, { mood: 'night' }), { boaz, blanket, ruth } = sleeping(), high = P2() ? 5.6 : 4.4; await arrive(10.6, '夜裡，走到禾場邊');
  await tell(8, 9, { '到了夜半': 'wind', '忽然驚醒': () => { boaz.wake('sit'); play('drum'); }, '翻過身來': () => { boaz.face('side'); }, '不料有女子': () => { highlight(ruth, 3, '#d8d0ff'); }, '你是誰': () => { boaz.named(2.4); play('chime'); }, '婢女路得': () => { ruth.face('side', true); ruth.named(3); }, '用你的衣襟': () => { place.cloak = figure('wingcloak', 12.4, high, -3.2, { k: P2() ? 1.1 : 1.24, color: '#ffe8b8' }); place.light = presence(12.4, -2.6, 0.4); bg(place.cloak.form(1.8)); bg(place.light.to(1, 1.8)); play('light'); }, '至近的親屬': 'harp' }, { endHold: 1.4 });
  await tell(10, 11, { '蒙耶和華賜福': () => { boaz.face('pray'); play('chime'); }, '末後的恩': () => { boaz.face('side'); bg(place.cloak.fade(2)); bg(place.light.to(0.5, 3)); }, '不要懼怕': 'breath', '我必照著行': 'drum', '賢德的女子': () => { sparkle(ruth, '#ffe2a0', 30); play('harp'); } }, { endHold: 0.8 });
  await tell(12, 13, { '比我更近': () => { glimpse('human:kinsman:down:royal', 12.4, high + 0.6, { size: 2.6, seconds: 3 }); play('low'); }, '盡親屬的本分': 'chime', '永生的耶和華': () => { play('light'); bg(place.light.to(1.3, 1.4).then(() => place.light.to(0.3, 3))); boaz.face('pray'); }, '盡了本分': () => boaz.face('side'), '躺到天亮': () => { ruth.face('sit'); boaz.face('up'); play('star'); } }, { endHold: 3 }); await close();
}

async function sixMeasures() {
  const before = { ...SKY.mist, top: '#3c4878', mid: '#6c7898', bot: '#a8a0ac', fog: '#7c84a0', hemi: '#c4ccec', key: '#c8d0ec', hemiI: 0.98, keyI: 0.9, stars: 0.3, fogN: 7, fogF: 40 }, ground = threshingGround(before, { mood: 'rest' }), boaz = cast('波阿斯', 11.4, { flip: true, z: -1.6 }), ruth = cast('路得', 7.4, { garb: NEW_CLOTHES, z: -1.2, speed: 1.8 }), shawl = new Actor('shawl:0', 9.2, -0.2, { scale: 0.96, birth: 0.001, shadow: false });
  await arrive(10, '天還沒亮，走到禾場', { mark: 5 });
  await tell(14, 14, { '就起來了': () => { ruth.face('down'); play('breath'); }, '不可使人知道': () => { boaz.named(2.4); play('low'); } }, { endHold: 0.6 });
  // 六簸箕大麥，一簸箕一簸箕倒進外衣
  const trays = [[6, 2.6], [7.6, 1.2], [9.2, 2.8], [11, 1.2], [12.6, 2.6], [14.2, 1.2]].map(([x, z]) => new Actor('graintray', x, z, { scale: 0.8, shadow: false })); let told = false, level = 0; release(0.6, [6.4, 9, 7.4]);
  bg(tell(15, 15, { '打開你所披的': () => { bg(shawl.birth(0.8)); play('chime'); } }, { endHold: 0.8 }).then(() => { told = true; }));
  await reachEach(trays, '撮大麥，倒在外衣裡', tray => { bg(fly(tray, () => [9.2, 1.5, -0.1], 0.6, 1).then(() => { level++; shawl.setArt(`shawl:${level}`); sparkle({ x: 9.2, y: 0.9, z: 0 }, '#ffe08a', 12, 0.2); play('pop'); tray.remove(); })); }, 1.4); await until(() => told && level === 6); look(10, [6.1, 10, 8.2], { turn: 'side', up: [3.5, 2.9] });
  await walkTo(ruth, 8.6, -0.7); shawl.remove(); shoulder(ruth, 'shawlbag', { scale: 0.8, dx: -0.4, dy: 0.96 }); play('step'); bg(tweenEnv({ ...SKY.dawn }, 5)); bg(walkTo(ruth, -8, -0.7, true)); boaz.face('side', true); await wait(3); await close(1);
  // 回到婆婆那裡
  const street = await changeScene(() => { const homes = village({ ...SKY.dawn, place: 'ephrath' }, { start: 0, houses: 7, well: null }); homes.light(0.1); setMood('rest'); const naomi = cast('年老的拿俄米', 8.6, { z: -1.4 }), ruth = cast('路得', 18, { garb: NEW_CLOTHES, flip: true, speed: 2 }), bag = shoulder(ruth, 'shawlbag', { scale: 0.8, dx: -0.4, dy: 0.96 }); return { homes, naomi, ruth, bag }; }, { dark: 0.1 }); standBy(10.2);
  await tell(16, 17, { '路得回到': () => { bg(walkTo(street.ruth, 10.6, -1.1, true)); play('step'); }, '怎麼樣了': () => { street.naomi.named(2.4); play('chime'); }, '述說了一遍': () => { street.ruth.named(2.4); }, '六簸箕大麥': () => { street.bag.drop(); const heap = new Actor('barleyheap:1', 9.6, -0.4, { birth: 0.001 }); bg(heap.birth(0.9)); street.naomi.face('down'); sparkle(heap, '#ffe08a', 24, 0.6); play('harp'); }, '不可空手': () => { glimpse('carrybasket:full', 9.6, pictureHeight() + 0.6, { size: 2.6, seconds: 3 }); play('flute'); } }, { endHold: 0.8 });
  await tell(18, 18, { '安坐等候': () => { [street.naomi, street.ruth].forEach(person => person.face('sit')); bg(tweenEnv({ ...SKY.morning }, 6)); }, '今日不辦成': () => { const boaz = cast('波阿斯', 24, { flip: true, z: -3.4, speed: 3 }); boaz.named(3.4); bg(walkTo(boaz, -14, -3.4, true)); play('step'); }, '必不休息': 'drum' }, { endHold: 3 }); await close(1.8);
}

export const SCENES = [aRestingPlace, winnowing, whoAreYou, sixMeasures];
